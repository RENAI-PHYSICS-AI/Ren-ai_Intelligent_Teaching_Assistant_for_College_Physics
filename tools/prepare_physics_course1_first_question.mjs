import fs from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve('tmp/lesson_data/course1_question_page.json');
const output = path.resolve('tmp/lesson_data/course1_question_pages_01_02.json');
const course = JSON.parse(await fs.readFile(source, 'utf8'));
const lesson = course.lessons.find(item => item.no === 1);
if (lesson?.slides[8]?.title !== '同伴讨论｜谁走得更远' || !lesson.slides[8].answer
    || lesson.slides[8].equation || lesson.slides.length !== 24 || lesson.questionOnlyBefore)
  throw new Error('First lesson screenshot does not match current source');
lesson.questionOnlyBefore = [9];
lesson.answerOnlyFor = [9];
await fs.writeFile(output, JSON.stringify(course, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ output, course: course.course, lesson: 1, questionPage: 9, answerOnlyPage: 10 }));
