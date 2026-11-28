import fs from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve('tmp/lesson_data/course1_question_pages_01_02.json');
const output = path.resolve('tmp/lesson_data/course1_question_pages_01_02_full_answer.json');
const course = JSON.parse(await fs.readFile(source, 'utf8'));
const first = course.lessons.find(item => item.no === 1);
if (first?.slides[8]?.title !== '同伴讨论｜谁走得更远'
    || JSON.stringify(first.questionOnlyBefore) !== '[9]'
    || JSON.stringify(first.answerOnlyFor) !== '[9]') throw new Error('Latest lesson revision mismatch');
delete first.answerOnlyFor;
await fs.writeFile(output, JSON.stringify(course, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ output, questionPage: 9, fullQuestionAndAnswerPage: 10, unchangedSlides: 24 }));
