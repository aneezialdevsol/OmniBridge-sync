import { GoogleGenAI, Type } from '@google/genai';

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to enable AI transcription and requirement intelligence.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonSafe(rawText, fallback) {
  if (!rawText) return fallback;
  try {
    return JSON.parse(rawText.trim());
  } catch {
    const match = rawText.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) {
      return JSON.parse(match[0]);
    }
    throw new Error('AI response could not be parsed as valid JSON.');
  }
}

export async function transcribeAudioChunk({ base64Audio, mimeType, speakerName, speakerRole }) {
  const ai = getAiClient();
  const cleanMime = mimeType.split(';')[0].trim() || 'audio/webm';

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: cleanMime,
            data: base64Audio,
          },
        },
        {
          text: `Transcribe this spoken English audio clip from a software requirement meeting (${speakerRole}: ${speakerName}). Return only the clean verbatim spoken text. If the audio is silent or contains no clear speech, return an empty string.`,
        },
      ],
    },
  });

  return (response.text || '').trim();
}

export async function analyzeTranscriptForRequirements({
  projectName,
  meetingTitle,
  transcriptSegments,
  existingRequirements,
  existingQuestions,
}) {
  const ai = getAiClient();

  const transcriptBlock = transcriptSegments
    .map(
      (s) =>
        `[${s.segmentId}] (${s.startTimestamp}) ${s.speakerRole} (${s.speakerName}): "${s.transcriptText}"`,
    )
    .join('\n');

  const existingReqBlock =
    existingRequirements.length > 0
      ? existingRequirements
          .map((r) => `- ${r.code} (${r.requirementType}, ${r.approvalStatus}): ${r.requirementText}`)
          .join('\n')
      : 'None yet.';

  const existingQuestionBlock =
    existingQuestions.length > 0
      ? existingQuestions.map((q) => `- ${q.questionText} (Status: ${q.status})`).join('\n')
      : 'None yet.';

  const prompt = `Analyze this live client-developer meeting transcript for project "${projectName}" (Meeting: "${meetingTitle}").

TRANSCRIPT SEGMENTS:
${transcriptBlock}

ALREADY EXTRACTED REQUIREMENTS (do not duplicate these):
${existingReqBlock}

ALREADY ASKED OR SUGGESTED CLARIFICATION QUESTIONS (do not repeat these):
${existingQuestionBlock}

Tasks:
1. Identify NEW software requirements expressed in the transcript that are not already in ALREADY EXTRACTED REQUIREMENTS.
2. Classify each as "Functional" or "Non-Functional".
3. Detect ambiguity (e.g., vague words like "fast", "secure", "user-friendly", "scalable", missing thresholds, missing error/cancellation rules).
4. Link each extracted requirement to the exact source segmentId(s) from the transcript.
5. Never mark a requirement as Confirmed; set initial status to "Needs Clarification" if ambiguous, otherwise "New".
6. For any ambiguous or incomplete requirement (new or existing needing details), suggest concise, practical interview follow-up questions the developer can ask the client.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are the OmniBridge Sync Requirement Intelligence Engine. Extract precise, grounded software requirements strictly from the provided transcript. Never invent facts not mentioned by participants.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          extractedRequirements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                requirementText: { type: Type.STRING },
                requirementType: { type: Type.STRING },
                isAmbiguous: { type: Type.BOOLEAN },
                ambiguityIssue: { type: Type.STRING },
                missingInformation: { type: Type.STRING },
                confidenceScore: { type: Type.NUMBER },
                sourceSegmentIds: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'requirementText',
                'requirementType',
                'isAmbiguous',
                'ambiguityIssue',
                'missingInformation',
                'confidenceScore',
                'sourceSegmentIds',
              ],
            },
          },
          suggestedQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                questionText: { type: Type.STRING },
                targetRequirementText: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: ['questionText', 'targetRequirementText', 'rationale'],
            },
          },
        },
        required: ['extractedRequirements', 'suggestedQuestions'],
      },
    },
  });

  return parseJsonSafe(response.text, {
    extractedRequirements: [],
    suggestedQuestions: [],
  });
}

export async function refineRequirementWithAnswer({
  requirementText,
  requirementType,
  questionText,
  answerText,
}) {
  const ai = getAiClient();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Original Requirement (${requirementType}): "${requirementText}"
Clarification Question Asked: "${questionText}"
Client's Answer: "${answerText}"

Rewrite the requirement clearly incorporating the client's answer, and evaluate whether any ambiguity still remains.`,
    config: {
      systemInstruction:
        'You are a senior requirement engineer refining software specifications based on client clarification answers.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          refinedRequirementText: { type: Type.STRING },
          isStillAmbiguous: { type: Type.BOOLEAN },
          remainingIssue: { type: Type.STRING },
          missingInformation: { type: Type.STRING },
        },
        required: [
          'refinedRequirementText',
          'isStillAmbiguous',
          'remainingIssue',
          'missingInformation',
        ],
      },
    },
  });

  return parseJsonSafe(response.text, {
    refinedRequirementText: requirementText,
    isStillAmbiguous: false,
    remainingIssue: '',
    missingInformation: '',
  });
}

export async function generateMeetingSummaryReport({
  meetingTitle,
  projectName,
  transcriptSegments,
  requirements,
}) {
  const ai = getAiClient();

  const transcriptBlock =
    transcriptSegments.length > 0
      ? transcriptSegments
          .map((s) => `(${s.startTimestamp}) ${s.speakerRole} (${s.speakerName}): ${s.transcriptText}`)
          .join('\n')
      : 'No transcript segments recorded.';

  const reqBlock =
    requirements.length > 0
      ? requirements
          .map((r) => `${r.code} [${r.requirementType}] (${r.approvalStatus}): ${r.requirementText}`)
          .join('\n')
      : 'No requirements extracted yet.';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Generate a structured meeting summary for:
Meeting: ${meetingTitle}
Project: ${projectName}

TRANSCRIPT (Source of Truth):
${transcriptBlock}

IDENTIFIED REQUIREMENTS:
${reqBlock}`,
    config: {
      systemInstruction:
        'Summarize the software requirements meeting concisely and accurately using only facts from the transcript and requirement records.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summaryText: { type: Type.STRING },
          keyDecisions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          openActionItems: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['summaryText', 'keyDecisions', 'openActionItems'],
      },
    },
  });

  return parseJsonSafe(response.text, {
    summaryText: 'Meeting completed.',
    keyDecisions: [],
    openActionItems: [],
  });
}
