import fs from 'node:fs/promises';
import path from 'node:path';

// This revision is deliberately restricted to the page identified by the user.
const source = path.resolve('tmp/lesson_data/course1_textbook_homework.json');
const output = path.resolve('tmp/lesson_data/course1_question_page.json');
const course = JSON.parse(await fs.readFile(source, 'utf8'));
const lesson = course.lessons.find(item => item.no === 2);
if (lesson?.slides[8]?.title !== '同伴判断｜v与a' || lesson.slides[8].answer === ''
    || lesson.slides[8].equation || lesson.slides.length !== 24) throw new Error('Screenshot lesson mismatch');
lesson.questionOnlyBefore = [9];
await fs.writeFile(output, JSON.stringify(course, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ output, course: course.course, lesson: 2, questionPage: 9, answerPage: 10 }));
