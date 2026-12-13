const skillCatalog = [
  {
    name: 'Python',
    category: 'Programming',
    difficulty: 'Beginner',
    prerequisites: [],
    recommendedNextSkills: ['Data Science', 'Machine Learning', 'Artificial Intelligence', 'SQL', 'Data Analytics'],
    learningObjectives: ['Write readable Python programs', 'Use core data structures', 'Work with files and common libraries'],
    careerRelevance: ['software developer', 'data science', 'machine learning', 'artificial intelligence', 'automation'],
    aliases: ['python programming', 'python basics'],
  },
  {
    name: 'Java',
    category: 'Programming',
    difficulty: 'Beginner',
    prerequisites: [],
    recommendedNextSkills: ['JavaScript', 'SQL', 'Python', 'Data Science', 'Machine Learning', 'Artificial Intelligence'],
    learningObjectives: ['Use object-oriented programming', 'Build Java applications', 'Work with collections and exceptions'],
    careerRelevance: ['software developer', 'backend developer', 'mobile developer'],
    aliases: ['java programming'],
  },
  {
    name: 'JavaScript',
    category: 'Web Development',
    difficulty: 'Beginner',
    prerequisites: ['HTML and CSS'],
    recommendedNextSkills: ['React', 'Node.js', 'HTML and CSS'],
    learningObjectives: ['Understand modern JavaScript', 'Build interactive web experiences', 'Work with asynchronous code'],
    careerRelevance: ['software developer', 'web developer', 'full-stack developer', 'frontend developer'],
    aliases: ['js'],
  },
  {
    name: 'React',
    category: 'Web Development',
    difficulty: 'Intermediate',
    prerequisites: ['JavaScript', 'HTML and CSS'],
    recommendedNextSkills: ['Node.js', 'SQL'],
    learningObjectives: ['Build component-based interfaces', 'Manage application state', 'Create responsive single-page applications'],
    careerRelevance: ['software developer', 'web developer', 'full-stack developer', 'frontend developer'],
    aliases: ['reactjs', 'react.js'],
  },
  {
    name: 'Node.js',
    category: 'Web Development',
    difficulty: 'Intermediate',
    prerequisites: ['JavaScript'],
    recommendedNextSkills: ['SQL', 'React'],
    learningObjectives: ['Build server-side JavaScript applications', 'Create APIs', 'Connect applications to databases'],
    careerRelevance: ['software developer', 'backend developer', 'full-stack developer'],
    aliases: ['node', 'nodejs'],
  },
  {
    name: 'HTML and CSS',
    category: 'Web Development',
    difficulty: 'Beginner',
    prerequisites: [],
    recommendedNextSkills: ['JavaScript', 'UI/UX Design'],
    learningObjectives: ['Structure web pages accessibly', 'Style responsive layouts', 'Apply foundational web design principles'],
    careerRelevance: ['web developer', 'full-stack developer', 'frontend developer', 'ui/ux design'],
    aliases: ['html', 'css', 'web development basics', 'web design'],
  },
  {
    name: 'UI/UX Design',
    category: 'Design',
    difficulty: 'Beginner',
    prerequisites: [],
    recommendedNextSkills: ['Graphic Design', 'HTML and CSS'],
    learningObjectives: ['Research user needs', 'Create wireframes and prototypes', 'Evaluate usability'],
    careerRelevance: ['ui/ux design', 'product designer', 'designer'],
    aliases: ['ui ux', 'ui design', 'ux design', 'user experience', 'user interface'],
  },
  {
    name: 'Data Science',
    category: 'Data',
    difficulty: 'Intermediate',
    prerequisites: ['Python', 'Statistics'],
    recommendedNextSkills: ['Machine Learning', 'Data Analytics', 'SQL'],
    learningObjectives: ['Explore and clean datasets', 'Apply statistical reasoning', 'Communicate data-driven findings'],
    careerRelevance: ['data science', 'data scientist', 'analytics', 'machine learning'],
    aliases: ['data scientist'],
  },
  {
    name: 'Machine Learning',
    category: 'Data and AI',
    difficulty: 'Advanced',
    prerequisites: ['Python', 'Data Science'],
    recommendedNextSkills: ['Artificial Intelligence', 'Data Science'],
    learningObjectives: ['Prepare data for models', 'Train and evaluate predictive models', 'Understand model limitations'],
    careerRelevance: ['machine learning', 'artificial intelligence', 'data science'],
    aliases: ['ml'],
  },
  {
    name: 'Artificial Intelligence',
    category: 'Data and AI',
    difficulty: 'Advanced',
    prerequisites: ['Python', 'Machine Learning'],
    recommendedNextSkills: ['Machine Learning', 'Data Science'],
    learningObjectives: ['Understand core AI approaches', 'Explore intelligent systems', 'Assess responsible AI applications'],
    careerRelevance: ['artificial intelligence', 'ai', 'machine learning'],
    aliases: ['ai'],
  },
  {
    name: 'SQL',
    category: 'Data',
    difficulty: 'Beginner',
    prerequisites: [],
    recommendedNextSkills: ['Data Analytics', 'Data Science', 'Business Analytics'],
    learningObjectives: ['Query relational databases', 'Join and summarize records', 'Design clear data queries'],
    careerRelevance: ['software developer', 'data science', 'data analyst', 'analytics', 'business analytics'],
    aliases: ['database', 'databases', 'sql queries'],
  },
  {
    name: 'Data Analytics',
    category: 'Data',
    difficulty: 'Beginner',
    prerequisites: ['Excel', 'SQL'],
    recommendedNextSkills: ['Data Science', 'Business Analytics'],
    learningObjectives: ['Clean and analyze data', 'Build useful visual summaries', 'Translate findings into recommendations'],
    careerRelevance: ['data analyst', 'data science', 'analytics', 'business analytics'],
    aliases: ['data analysis', 'data analyst'],
  },
  {
    name: 'Digital Marketing',
    category: 'Marketing',
    difficulty: 'Beginner',
    prerequisites: [],
    recommendedNextSkills: ['Data Analytics', 'Graphic Design', 'Communication Skills'],
    learningObjectives: ['Plan digital campaigns', 'Understand audience and channel metrics', 'Create measurable marketing goals'],
    careerRelevance: ['digital marketing', 'marketing', 'content marketing'],
    aliases: ['marketing', 'online marketing'],
  },
  {
    name: 'Communication Skills',
    category: 'Professional Skills',
    difficulty: 'Beginner',
    prerequisites: [],
    recommendedNextSkills: ['Public Speaking'],
    learningObjectives: ['Communicate ideas clearly', 'Practice active listening', 'Adapt communication to an audience'],
    careerRelevance: ['communication', 'leadership', 'professional development'],
    aliases: ['communication', 'interpersonal skills'],
  },
  {
    name: 'Public Speaking',
    category: 'Professional Skills',
    difficulty: 'Beginner',
    prerequisites: ['Communication Skills'],
    recommendedNextSkills: ['Communication Skills'],
    learningObjectives: ['Structure a clear presentation', 'Speak confidently to an audience', 'Use feedback to improve delivery'],
    careerRelevance: ['public speaking', 'communication', 'leadership'],
    aliases: ['presentation skills', 'presentations'],
  },
  {
    name: 'Graphic Design',
    category: 'Design',
    difficulty: 'Beginner',
    prerequisites: [],
    recommendedNextSkills: ['UI/UX Design', 'Digital Marketing'],
    learningObjectives: ['Apply visual hierarchy', 'Use color and typography effectively', 'Create consistent visual assets'],
    careerRelevance: ['graphic design', 'designer', 'digital marketing'],
    aliases: ['visual design'],
  },
  {
    name: 'Excel',
    category: 'Business and Data',
    difficulty: 'Beginner',
    prerequisites: [],
    recommendedNextSkills: ['Data Analytics', 'Business Analytics'],
    learningObjectives: ['Organize and validate data', 'Use formulas and pivot tables', 'Create clear spreadsheet summaries'],
    careerRelevance: ['business analytics', 'data analyst', 'analytics', 'business'],
    aliases: ['spreadsheets', 'microsoft excel'],
  },
  {
    name: 'Business Analytics',
    category: 'Business and Data',
    difficulty: 'Intermediate',
    prerequisites: ['Excel', 'Data Analytics'],
    recommendedNextSkills: ['Data Science', 'SQL'],
    learningObjectives: ['Frame business questions with data', 'Interpret performance metrics', 'Present evidence-based recommendations'],
    careerRelevance: ['business analytics', 'business analyst', 'analytics'],
    aliases: ['business analysis', 'business analyst'],
  },
];

const careerPaths = [
  { pattern: /full[\s-]?stack|web developer|website developer/i, name: 'Full-stack developer', skills: ['HTML and CSS', 'JavaScript', 'React', 'Node.js', 'SQL'] },
  { pattern: /software developer|software engineer|\bdeveloper\b/i, name: 'Software developer', skills: ['JavaScript', 'Python', 'SQL', 'React'] },
  { pattern: /data scientist|data science/i, name: 'Data science', skills: ['Python', 'SQL', 'Data Analytics', 'Data Science', 'Machine Learning'] },
  { pattern: /data analyst|data analytics/i, name: 'Data analyst', skills: ['Excel', 'SQL', 'Data Analytics', 'Business Analytics'] },
  { pattern: /ui.?ux|user experience|product designer/i, name: 'UI/UX designer', skills: ['UI/UX Design', 'Graphic Design', 'HTML and CSS'] },
  { pattern: /digital marketing|marketer/i, name: 'Digital marketer', skills: ['Digital Marketing', 'Data Analytics', 'Graphic Design', 'Communication Skills'] },
  { pattern: /communicat|public speak|presentation/i, name: 'Confident communicator', skills: ['Communication Skills', 'Public Speaking'] },
  { pattern: /artificial intelligence|\bai\b|machine learning/i, name: 'AI and machine learning', skills: ['Python', 'SQL', 'Data Science', 'Machine Learning', 'Artificial Intelligence'] },
];

function normalizeText(value) {
  return typeof value === 'string'
    ? value.toLowerCase().replace(/[^a-z0-9+#./ -]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[.,!?;:]+|[.,!?;:]+$/g, '')
    : '';
}

function skillMatchesText(skill, text) {
  return [skill.name, ...(skill.aliases || [])].some((term) => {
    const normalized = normalizeText(term);
    return normalized && (` ${text} `).includes(` ${normalized} `);
  });
}

function getSkill(name) {
  const normalized = normalizeText(name);
  return skillCatalog.find((skill) => normalizeText(skill.name) === normalized
    || (skill.aliases || []).some((alias) => normalizeText(alias) === normalized));
}

export function analyzeLearningGoal(question, currentSkills = []) {
  const text = normalizeText(question);
  const matchedSkills = skillCatalog.filter((skill) => skillMatchesText(skill, text)).map((skill) => skill.name);
  const career = careerPaths.find((item) => item.pattern.test(text));
  const level = /\badvanced|expert|experienced|proficient\b/.test(text)
    ? 'Advanced'
    : /\bintermediate|some experience|know the basics|basic knowledge\b/.test(text)
      ? 'Intermediate'
      : /\bbeginner|from scratch|from basics|absolute basics|new to\b/.test(text)
        ? 'Beginner'
        : '';
  const knownSkills = (Array.isArray(currentSkills) ? currentSkills : [])
    .map((item) => typeof item === 'string' ? item : item?.name)
    .filter((name) => typeof name === 'string');
  const statedKnownSkills = skillCatalog
    .filter((skill) => new RegExp(`\\b(?:know|learned|already know|basic|familiar with|after|beyond)\\b.{0,35}\\b${skill.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text))
    .map((skill) => skill.name);
  const known = [...new Set([...knownSkills, ...statedKnownSkills])]
    .map((name) => getSkill(name)?.name)
    .filter(Boolean);
  const genericBeginnerGoal = /\b(recommend|suggest|choose|pick)\b.{0,30}\bskill\b|\bskill\b.{0,25}\bbeginner\b/.test(text);
  const genericSkills = genericBeginnerGoal && matchedSkills.length === 0
    ? ['Python', 'HTML and CSS', 'Communication Skills']
    : [];

  return {
    question: typeof question === 'string' ? question.trim() : '',
    text,
    matchedSkills,
    targetSkills: career?.skills || (matchedSkills.length ? matchedSkills : genericSkills),
    careerGoal: career?.name || '',
    level,
    currentSkills: known,
    intent: /\b(class|classes|alumni class|join)\b/.test(text)
      ? 'classes'
      : /\b(teacher|teachers|tutor|mentor|teach|who teaches)\b/.test(text)
        ? 'teachers'
        : /\broadmap|learning path|career path|become\b/.test(text) ? 'roadmap' : 'recommendations',
  };
}

function skillRelevance(skill, analysis) {
  const normalizedTargets = (analysis.targetSkills || []).map(normalizeText);
  const exact = analysis.matchedSkills.includes(skill.name) || normalizedTargets.includes(normalizeText(skill.name));
  const related = (analysis.matchedSkills || []).some((matchedName) => {
    const matched = getSkill(matchedName);
    return matched?.recommendedNextSkills.some((name) => normalizeText(name) === normalizeText(skill.name))
      || skill.recommendedNextSkills.some((name) => normalizeText(name) === normalizeText(matchedName));
  }) || (skill.prerequisites || []).some((prerequisite) => (analysis.currentSkills || [])
    .some((known) => normalizeText(known) === normalizeText(prerequisite)));
  const categoryRelated = (analysis.matchedSkills || []).some((matchedName) => getSkill(matchedName)?.category === skill.category);
  const careerRelevant = Boolean(analysis.careerGoal
    && skill.careerRelevance.some((term) => analysis.careerGoal.toLowerCase().includes(term)));
  return { exact, related: related || categoryRelated, careerRelevant };
}

function isDifficultySuitable(difficulty, level) {
  if (!level) return true;
  const order = { Beginner: 1, Intermediate: 2, Advanced: 3 };
  return Math.abs(order[difficulty] - order[level]) <= 1;
}

export function calculateMatchScore(item, analysis, kind = 'skill') {
  const itemSkills = kind === 'teacher'
    ? (item.skills || []).map((skill) => typeof skill === 'string' ? skill : skill?.name).filter(Boolean)
    : kind === 'class'
      ? [item.skill, item.title, item.description].filter((value) => typeof value === 'string')
      : [item.name || item.skill].filter((value) => typeof value === 'string');
  const relevantSkills = itemSkills.map((name) => getSkill(name)).filter(Boolean);
  const exact = itemSkills.some((name) => [...(analysis.matchedSkills || []), ...(analysis.targetSkills || [])].some((matched) => {
    const target = getSkill(matched);
    return normalizeText(name) === normalizeText(matched)
      || (target && normalizeText(name) === normalizeText(target.name));
  }));
  const related = relevantSkills.some((skill) => skillRelevance(skill, analysis).related)
    || itemSkills.some((name) => (analysis.targetSkills || []).some((target) => {
      const targetSkill = getSkill(target);
      return targetSkill?.recommendedNextSkills.some((next) => normalizeText(next) === normalizeText(name));
    }));
  const careerRelevant = relevantSkills.some((skill) => skillRelevance(skill, analysis).careerRelevant)
    || Boolean(analysis.careerGoal && itemSkills.some((name) => analysis.targetSkills
      ?.some((target) => normalizeText(target) === normalizeText(name))));
  const itemDifficulty = relevantSkills[0]?.difficulty || item.level || item.difficulty;
  const difficultySuitable = !analysis.level || !itemDifficulty || isDifficultySuitable(itemDifficulty, analysis.level);
  const learningPathRelevant = relevantSkills.some((skill) => (analysis.targetSkills || [])
    .some((target) => skillRelevance(skill, { ...analysis, matchedSkills: [target] }).related));

  let score = 0;
  if (exact) score += 40;
  else if (related) score += 25;
  if (careerRelevant) score += 20;
  if (difficultySuitable) score += 10;
  if (learningPathRelevant) score += 5;
  return Math.min(100, score);
}

export function recommendSkills(questionOrAnalysis, currentSkills = [], limit = 5) {
  const analysis = typeof questionOrAnalysis === 'string'
    ? analyzeLearningGoal(questionOrAnalysis, currentSkills)
    : questionOrAnalysis;
  const known = new Set((analysis.currentSkills || []).map(normalizeText));
  return skillCatalog
    .filter((skill) => !known.has(normalizeText(skill.name)))
    .map((skill) => ({ ...skill, matchScore: calculateMatchScore(skill, analysis, 'skill') }))
    .filter((skill) => skill.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore || a.name.localeCompare(b.name))
    .slice(0, Math.max(0, limit));
}

function dataSkillNames(item, kind) {
  if (kind === 'teacher') return (item.skills || [])
    .map((skill) => typeof skill === 'string' ? skill : skill?.name).filter(Boolean);
  return [item.skill, item.title, item.description].filter((value) => typeof value === 'string');
}

function withScore(item, analysis, kind) {
  const matchScore = calculateMatchScore(item, analysis, kind);
  const matchedSkill = dataSkillNames(item, kind).find((name) => (
    (analysis.targetSkills || []).some((target) => {
      const normalizedName = normalizeText(name);
      return normalizedName === normalizeText(target)
        || normalizedName.includes(normalizeText(target))
        || normalizeText(target).includes(normalizedName);
    })
  ));
  return { ...item, matchScore, matchedSkill: matchedSkill || dataSkillNames(item, kind)[0] || '' };
}

export function matchTeachers(teachers, questionOrAnalysis, currentSkills = []) {
  const analysis = typeof questionOrAnalysis === 'string'
    ? analyzeLearningGoal(questionOrAnalysis, currentSkills)
    : questionOrAnalysis;
  return (Array.isArray(teachers) ? teachers : [])
    .map((teacher) => withScore(teacher, analysis, 'teacher'))
    .filter((teacher) => teacher.matchScore >= 20
      && (teacher.skills || []).length > 0
      && ((analysis.targetSkills || []).length > 0 || (analysis.matchedSkills || []).length > 0 || analysis.careerGoal))
    .sort((a, b) => b.matchScore - a.matchScore || String(a.fullName || '').localeCompare(String(b.fullName || '')));
}

export function matchAlumniClasses(classes, questionOrAnalysis, currentSkills = []) {
  const analysis = typeof questionOrAnalysis === 'string'
    ? analyzeLearningGoal(questionOrAnalysis, currentSkills)
    : questionOrAnalysis;
  return (Array.isArray(classes) ? classes : [])
    .filter((item) => item.status === 'PUBLISHED')
    .map((item) => withScore(item, analysis, 'class'))
    .filter((item) => item.matchScore >= 20
      || (analysis.intent === 'classes' && analysis.level
        && [item.level, item.difficulty].some((value) => normalizeText(value) === normalizeText(analysis.level))))
    .sort((a, b) => b.matchScore - a.matchScore || String(a.title || '').localeCompare(String(b.title || '')));
}

export function generateLearningRoadmap({
  goal = '',
  level = 'Beginner',
  currentSkills = [],
  dailyHours = 1,
  targetSkills = [],
} = {}) {
  const analysis = analyzeLearningGoal(goal, currentSkills);
  const goalSkills = targetSkills.length
    ? targetSkills
    : analysis.targetSkills.length ? analysis.targetSkills : recommendSkills(goal, currentSkills, 4).map((skill) => skill.name);
  const knownNames = [...new Set([
    ...analysis.currentSkills,
    ...(Array.isArray(currentSkills) ? currentSkills : [])
      .map((item) => typeof item === 'string' ? item : item?.name)
      .filter(Boolean),
  ].map((name) => getSkill(name)?.name).filter(Boolean))];
  const known = new Set(knownNames.map(normalizeText));
  const remaining = goalSkills.filter((name) => !known.has(normalizeText(name)));
  const hoursPerDay = Number.isFinite(Number(dailyHours)) && Number(dailyHours) > 0 ? Number(dailyHours) : 1;
  const normalizedLevel = ['Beginner', 'Intermediate', 'Advanced'].find((item) => item.toLowerCase() === String(level).toLowerCase())
    || analysis.level || 'Beginner';
  const levelFactor = normalizedLevel === 'Beginner' ? 1.15 : normalizedLevel === 'Advanced' ? 0.8 : 1;
  const phases = [];
  let week = 1;

  remaining.forEach((name, index) => {
    const skill = getSkill(name);
    if (!skill) return;
    const learningHours = skill.difficulty === 'Advanced' ? 28 : skill.difficulty === 'Intermediate' ? 22 : 16;
    const durationWeeks = Math.max(1, Math.ceil((learningHours * levelFactor) / (hoursPerDay * 5)));
    const endWeek = week + durationWeeks - 1;
    phases.push({
      title: skill.name,
      skills: [skill.name],
      durationWeeks,
      schedule: `Week ${week}${endWeek === week ? '' : `–${endWeek}`}`,
      learningObjectives: skill.learningObjectives,
      recommendedNextStep: index < remaining.length - 1
        ? `Continue with ${remaining[index + 1]}.`
        : `Practice ${skill.name} in a small project or real-world exercise.`,
    });
    week = endWeek + 1;
  });

  return {
    goal: analysis.careerGoal || goal.trim() || 'Explore a new skill',
    level: normalizedLevel,
    dailyHours: hoursPerDay,
    phases,
    estimatedWeeks: phases.reduce((total, phase) => total + phase.durationWeeks, 0),
    completedSkills: knownNames,
  };
}

export { skillCatalog };
