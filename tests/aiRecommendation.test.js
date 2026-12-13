import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeLearningGoal,
  calculateMatchScore,
  generateLearningRoadmap,
  matchAlumniClasses,
  matchTeachers,
  recommendSkills,
  skillCatalog,
} from '../src/utils/aiRecommendation.js';

test('skill catalog includes learning and career metadata for all requested skills', () => {
  assert.equal(skillCatalog.length, 18);
  for (const skill of skillCatalog) {
    assert.ok(skill.name);
    assert.ok(skill.category);
    assert.ok(skill.difficulty);
    assert.ok(Array.isArray(skill.prerequisites));
    assert.ok(Array.isArray(skill.recommendedNextSkills));
    assert.ok(Array.isArray(skill.learningObjectives));
    assert.ok(Array.isArray(skill.careerRelevance));
  }
});

test('full-stack goal recommends its ordered learning path and personalized roadmap', () => {
  const prompt = 'I want to become a full-stack developer.';
  const recommendations = recommendSkills(prompt).map((skill) => skill.name);
  const roadmap = generateLearningRoadmap({ goal: prompt, level: 'Beginner', dailyHours: 1 });
  assert.deepEqual(roadmap.phases.map((phase) => phase.title), ['HTML and CSS', 'JavaScript', 'React', 'Node.js', 'SQL']);
  assert.ok(recommendations.includes('React'));
  assert.ok(roadmap.phases.every((phase) => phase.learningObjectives.length > 0));
});

test('Python beginner query and known Java advanced query account for current knowledge', () => {
  const python = recommendSkills('I want to learn Python from scratch.');
  assert.equal(python[0].name, 'Python');
  const javaAnalysis = analyzeLearningGoal('I know Java and want to learn something advanced.');
  const advanced = recommendSkills(javaAnalysis);
  assert.deepEqual(javaAnalysis.currentSkills, ['Java']);
  assert.ok(advanced.some((skill) => ['Machine Learning', 'Artificial Intelligence'].includes(skill.name)));
  assert.ok(advanced.every((skill) => skill.name !== 'Java'));
});

test('data science, React teacher, and published digital marketing class prompts match relevant records', () => {
  const dataSkills = recommendSkills('Recommend skills for data science.').map((skill) => skill.name);
  assert.ok(dataSkills.includes('Data Science'));
  const teachers = [{
    uid: 'teacher-1',
    fullName: 'Existing Teacher',
    skills: [{ name: 'React', fee: 250 }],
  }, {
    uid: 'teacher-2',
    fullName: 'Unrelated Teacher',
    skills: [{ name: 'Excel', fee: 180 }],
  }];
  const matches = matchTeachers(teachers, 'Find teachers who teach React.');
  assert.equal(matches.length, 1);
  assert.equal(matches[0].fullName, 'Existing Teacher');
  assert.equal(matches[0].matchScore, calculateMatchScore(teachers[0], analyzeLearningGoal('Find teachers who teach React.'), 'teacher'));
  const classes = [
    { classId: 'published', title: 'Digital Marketing', skill: 'Digital Marketing', status: 'PUBLISHED', fee: 100 },
    { classId: 'draft', title: 'Digital Marketing Draft', skill: 'Digital Marketing', status: 'DRAFT', fee: 80 },
  ];
  const classMatches = matchAlumniClasses(classes, 'Show alumni classes for digital marketing.');
  assert.deepEqual(classMatches.map((item) => item.classId), ['published']);
  assert.ok(classMatches[0].matchScore > 0 && classMatches[0].matchScore <= 100);
});

test('beginner class discovery only includes published classes that list a beginner level', () => {
  const classes = [
    { classId: 'beginner', title: 'Foundations', status: 'PUBLISHED', difficulty: 'Beginner' },
    { classId: 'unspecified', title: 'Workshop', status: 'PUBLISHED' },
    { classId: 'draft', title: 'Beginner course', status: 'DRAFT', difficulty: 'Beginner' },
  ];
  assert.deepEqual(
    matchAlumniClasses(classes, 'Show me beginner-friendly classes.').map((item) => item.classId),
    ['beginner'],
  );
});

test('roadmap changes with level, known skills, and daily learning time', () => {
  const beginner = generateLearningRoadmap({
    goal: 'Create a roadmap for UI/UX design.',
    level: 'Beginner',
    currentSkills: [],
    dailyHours: 1,
  });
  const experienced = generateLearningRoadmap({
    goal: 'Create a roadmap for UI/UX design.',
    level: 'Advanced',
    currentSkills: ['UI/UX Design'],
    dailyHours: 3,
  });
  assert.equal(beginner.phases[0].title, 'UI/UX Design');
  assert.ok(beginner.estimatedWeeks > experienced.estimatedWeeks);
  assert.equal(experienced.phases[0].title, 'Graphic Design');
  assert.equal(experienced.completedSkills.includes('UI/UX Design'), true);
});
