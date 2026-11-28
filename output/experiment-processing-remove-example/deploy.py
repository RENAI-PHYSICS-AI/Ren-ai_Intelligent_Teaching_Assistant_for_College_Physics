"""Apply the feature-only patch and restart only the verified web process."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import time
import urllib.request

stage = Path(__file__).resolve().parent
root = Path('/home/guodi/agent_of_college_physics')
app_dir = root / 'agnet'
pid_file = root / '.runtime/pids/web.pid'
log_path = root / '.runtime/logs/web.log'
backup = stage / 'backup'
manifest = json.loads((stage / 'manifest.json').read_text())
files = ('experiment_processing.py',)
rollback = '--rollback' in sys.argv


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def web_process():
    pid = int(pid_file.read_text().strip())
    proc = Path('/proc') / str(pid)
    args = [os.fsdecode(arg) for arg in (proc / 'cmdline').read_bytes().split(b'\0') if arg]
    assert (proc / 'cwd').resolve() == app_dir, 'Unexpected web working directory'
    assert args[1:4] == [str(app_dir / '.venv/bin/streamlit'), 'run', 'app.py'], 'Unexpected web process'
    assert '--server.port=8502' in args, 'Unexpected web port'
    env = dict(os.fsdecode(item).split('=', 1) for item in (proc / 'environ').read_bytes().split(b'\0') if b'=' in item)
    return pid, args, env


def stop_web(pid):
    os.kill(pid, signal.SIGTERM)
    for _ in range(100):
        proc = Path('/proc') / str(pid)
        if not proc.exists():
            return
        try:
            if proc.joinpath('stat').read_text().split(') ')[1].startswith('Z '):
                return
        except FileNotFoundError:
            return
        time.sleep(0.1)
    raise RuntimeError('Web process did not exit gracefully; no forced termination applied')


def start_web(args, env):
    with log_path.open('ab') as log:
        child = subprocess.Popen(args, cwd=app_dir, env=env, stdin=subprocess.DEVNULL,
                                 stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    pid_file.write_text(str(child.pid) + '\n')
    for _ in range(40):
        if child.poll() is not None:
            raise RuntimeError('Web process exited during startup')
        try:
            with urllib.request.urlopen('http://127.0.0.1:8502/_stcore/health', timeout=1) as response:
                if response.status == 200:
                    return child.pid
        except OSError:
            pass
        time.sleep(0.25)
    child.terminate()
    child.wait(timeout=10)
    raise RuntimeError('Web health check failed')


def replace_file(source, destination):
    temporary = destination.with_name(destination.name + '.experiment-processing.tmp')
    shutil.copy2(source, temporary)
    os.replace(temporary, destination)


def restore_files():
    original = json.loads((backup / 'original.json').read_text())
    for name in files:
        target = app_dir / name
        if original[name]:
            replace_file(backup / name, target)
        else:
            target.unlink(missing_ok=True)


pid, args, env = web_process()
if rollback:
    assert backup.is_dir()
    stop_web(pid)
    restore_files()
    print(json.dumps({'rolled_back': True, 'web_pid': start_web(args, env)}))
    raise SystemExit

assert not backup.exists(), 'Rollout directory already used'
assert sha(app_dir / 'experiment_processing.py') == manifest['expected_sha256'], 'Server source changed since inspection'
for name in files:
    assert sha(stage / name) == manifest['files'][name], f'Staged checksum mismatch: {name}'
    compile((stage / name).read_text(encoding='utf-8'), name, 'exec')
backup.mkdir(mode=0o700)
original = {name: (app_dir / name).exists() for name in files}
for name, exists in original.items():
    if exists:
        shutil.copy2(app_dir / name, backup / name)
if log_path.exists():
    shutil.copy2(log_path, backup / 'web.log')
(backup / 'original.json').write_text(json.dumps(original))

stop_web(pid)
try:
    for name in files:
        replace_file(stage / name, app_dir / name)
    new_pid = start_web(args, env)
except Exception:
    restore_files()
    recovery_pid = start_web(args, env)
    print(json.dumps({'rolled_back': True, 'recovery_pid': recovery_pid}))
    raise
with urllib.request.urlopen('http://127.0.0.1:8501/_stcore/health', timeout=5) as response:
    assert response.status == 200
print(json.dumps({'deployed': True, 'web_pid': new_pid, 'backup': str(backup),
                  'files': {name: sha(app_dir / name) for name in files}}))
