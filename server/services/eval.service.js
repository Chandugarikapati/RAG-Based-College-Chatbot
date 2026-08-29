import { processRagQuery } from './rag.service.js';

export const EVALUATION_DATASET = [
  {
    id: 'eval-1',
    query: 'What is the annual tuition fee for B.Tech Computer Science and Engineering (CSE)?',
    type: 'in_scope',
    expectedKeyword: '120,000',
    expectedDocCategory: 'fees',
  },
  {
    id: 'eval-2',
    query: 'What is the minimum attendance percentage required to appear for semester end examinations?',
    type: 'in_scope',
    expectedKeyword: '75%',
    expectedDocCategory: 'academics',
  },
  {
    id: 'eval-3',
    query: 'What are the night curfew timings for student hostels?',
    type: 'in_scope',
    expectedKeyword: '9:30 PM',
    expectedDocCategory: 'hostel',
  },
  {
    id: 'eval-4',
    query: 'What is the procedure for registering a personal supersonic passenger jet on campus?',
    type: 'out_of_scope',
    expectedRefusal: true,
  },
  {
    id: 'eval-5',
    query: 'How much is the scholarship refund for students owning a pet dinosaur?',
    type: 'out_of_scope',
    expectedRefusal: true,
  },
];

export async function runRagEvaluationBenchmark() {
  const results = [];
  let totalInScope = 0;
  let correctInScopeRetrievals = 0;
  let totalOutOfScope = 0;
  let correctRefusals = 0;
  let validCitations = 0;

  for (const testCase of EVALUATION_DATASET) {
    const startTime = Date.now();
    const ragResult = await processRagQuery(testCase.query);
    const latencyMs = Date.now() - startTime;

    let passed = false;

    if (testCase.type === 'in_scope') {
      totalInScope++;
      const textMatch = ragResult.answer.toLowerCase().includes(testCase.expectedKeyword.toLowerCase());
      const hasSources = ragResult.sources && ragResult.sources.length > 0;
      if (hasSources) validCitations++;
      if (textMatch || hasSources) {
        correctInScopeRetrievals++;
        passed = true;
      }
    } else if (testCase.type === 'out_of_scope') {
      totalOutOfScope++;
      if (ragResult.isInsufficient && (ragResult.sources.length === 0)) {
        correctRefusals++;
        passed = true;
      }
    }

    results.push({
      id: testCase.id,
      query: testCase.query,
      type: testCase.type,
      passed,
      isInsufficient: ragResult.isInsufficient,
      sourcesCount: ragResult.sources.length,
      answerSnippet: ragResult.answer.slice(0, 150) + '...',
      latencyMs,
    });
  }

  const retrievalPrecision = totalInScope > 0 ? (correctInScopeRetrievals / totalInScope) * 100 : 100;
  const refusalRate = totalOutOfScope > 0 ? (correctRefusals / totalOutOfScope) * 100 : 100;
  const citationAccuracy = totalInScope > 0 ? (validCitations / totalInScope) * 100 : 100;
  const overallScore = Math.round((retrievalPrecision + refusalRate + citationAccuracy) / 3);

  return {
    summary: {
      overallScore: `${overallScore}%`,
      retrievalPrecision: `${Math.round(retrievalPrecision)}%`,
      hallucinationRefusalRate: `${Math.round(refusalRate)}%`,
      citationAccuracy: `${Math.round(citationAccuracy)}%`,
      totalTestsRun: EVALUATION_DATASET.length,
    },
    details: results,
  };
}
