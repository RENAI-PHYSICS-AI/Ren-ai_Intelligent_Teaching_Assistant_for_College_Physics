import fs from 'node:fs/promises';

for (const courseNumber of [1, 2]) {
  const course = JSON.parse(await fs.readFile(`tmp/lesson_data/course${courseNumber}_full_question_answers.json`, 'utf8'));
  for (const lesson of course.lessons) {
    lesson.questionOnlyBefore = [];
    for (const slide of lesson.slides) slide.questionScene = false;
  }
  await fs.writeFile(`tmp/lesson_data/course${courseNumber}_renderer_smoke.json`, JSON.stringify(course, null, 2) + '\n', 'utf8');
}
