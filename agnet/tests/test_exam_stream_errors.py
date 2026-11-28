from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

TEST_DIR = Path(__file__).resolve().parent
APP_DIR = TEST_DIR.parent
for candidate in (APP_DIR, TEST_DIR):
    if str(candidate) not in sys.path:
        sys.path.insert(0, str(candidate))

import llm
from test_exam_structured_fallback import FakeResponse


GRAMMAR_ERROR = {
    "error": {
        "message": 'Grammar error: Unimplemented keys: ["uniqueItems"]',
        "type": "BadRequestError",
        "code": 400,
    },
}


def sse_response(*events: dict) -> FakeResponse:
    lines = [
        b"data: " + json.dumps(event, ensure_ascii=False).encode("utf-8")
        for event in events
    ]
    lines.append(b"data: [DONE]")
    return FakeResponse(lines=lines, content_type="text/event-stream", status=200)


def content_event(text: str, finish_reason: str | None = None) -> dict:
    return {
        "choices": [{"delta": {"content": text}, "finish_reason": finish_reason}],
    }


class ExamStreamErrorTests(unittest.TestCase):
    def assert_model_api_error(self, response: FakeResponse) -> None:
        with self.assertRaises(RuntimeError) as raised:
            llm._collect_exam_completion(response)
        message = str(raised.exception)
        self.assertIn("模型接口返回错误", message)
        self.assertIn("uniqueItems", message)
        self.assertNotIn("缺少 choices", message)

    def test_http_200_sse_error_reports_backend_failure_not_missing_choices(self):
        self.assert_model_api_error(sse_response(GRAMMAR_ERROR))

    def test_http_200_json_error_reports_backend_failure_not_missing_choices(self):
        self.assert_model_api_error(FakeResponse(payload=GRAMMAR_ERROR, status=200))

    def test_error_after_partial_output_cannot_be_accepted_as_success(self):
        self.assert_model_api_error(sse_response(
            content_event('{"kind":"exam","questions":['),
            GRAMMAR_ERROR,
        ))

    def test_error_after_finished_content_still_cannot_be_accepted(self):
        self.assert_model_api_error(sse_response(
            content_event('{"kind":"exam"}', finish_reason="stop"),
            GRAMMAR_ERROR,
        ))

    def test_usage_only_event_with_empty_choices_remains_compatible(self):
        response = sse_response(
            content_event("最终答案", finish_reason="stop"),
            {
                "choices": [],
                "usage": {"prompt_tokens": 10, "completion_tokens": 4, "total_tokens": 14},
            },
        )
        self.assertEqual(llm._collect_exam_completion(response), ("最终答案", "stop"))

    def test_qwen_reasoning_counts_progress_without_leaking_into_output(self):
        progress = []
        response = sse_response(
            {"choices": [{"delta": {"reasoning": "内部分析不可展示"}}]},
            {"choices": [{"delta": {"reasoning": "继续分析", "content": "最终答案"}}]},
            {"choices": [{"delta": {}, "finish_reason": "stop"}]},
        )
        output, finish_reason = llm._collect_exam_completion(
            response,
            progress_callback=lambda reasoning, content: progress.append((reasoning, content)),
        )
        self.assertEqual(output, "最终答案")
        self.assertEqual(finish_reason, "stop")
        self.assertTrue(progress)
        self.assertEqual(progress[-1], (len("内部分析不可展示继续分析"), len("最终答案")))

    def test_unknown_json_without_choices_remains_a_protocol_error(self):
        with self.assertRaisesRegex(llm._ExamResponseProtocolError, "缺少 choices"):
            llm._collect_exam_completion(FakeResponse(payload={"unexpected": "value"}))

    def test_unknown_sse_without_choices_remains_a_protocol_error(self):
        with self.assertRaisesRegex(llm._ExamResponseProtocolError, "缺少 choices"):
            llm._collect_exam_completion(sse_response({"unexpected": "value"}))

    def test_empty_choices_without_usage_remains_a_protocol_error(self):
        with self.assertRaisesRegex(llm._ExamResponseProtocolError, "缺少 choices"):
            llm._collect_exam_completion(sse_response({"choices": []}))


if __name__ == "__main__":
    unittest.main()
