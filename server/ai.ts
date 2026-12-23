import { GoogleGenAI } from '@google/genai';
import type { Department, DepartmentCode, PriorityLevel } from '../src/types.js';

export interface AIAnalysisResult {
  issueCategory: string;
  issueIdentity: string;
  issueSummary: string;
  importantKeywords: string[];
  problemIndicators: string[];
  affectedPublicService: string;
  affectedInfrastructure: string;
  priorityLevel: PriorityLevel;
  departmentCode: DepartmentCode;
  routingRationale: string;
  suggestedAction: string;
  responseWindow: string;
}

export class AIConfigurationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 503) {
    super(message);
    this.name = 'AIConfigurationError';
    this.statusCode = statusCode;
  }
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim() ?? '';
  return key.length > 0 && key !== 'MY_GEMINI_API_KEY';
}

function getAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AIConfigurationError(
      'AI analysis is unavailable because GEMINI_API_KEY is not configured. Add it in Settings > Secrets and try again.',
      503,
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const VALID_PRIORITIES: PriorityLevel[] = ['Low', 'Medium', 'High', 'Critical'];
const VALID_DEPT_CODES: DepartmentCode[] = [
  'ROADS',
  'SANITATION',
  'WATER',
  'ELECTRICAL',
  'DRAINAGE',
  'PUBLIC_ADMIN',
];

export async function analyzeComplaintWithGemini(params: {
  title: string;
  description: string;
  state: string;
  district: string;
  cityOrVillage: string;
  locality: string;
  departments: Department[];
  imageBase64?: string | null;
  imageMimeType?: string | null;
}): Promise<AIAnalysisResult> {
  const ai = getAIClient();

  const departmentCatalog = params.departments
    .map(
      (d) =>
        `- ${d.code}: ${d.name} | Handles: ${d.categories.join(', ')} | Typical SLA: ${d.slaHours}h | Scope: ${d.description}`,
    )
    .join('\n');

  const systemInstruction = `You are the ResolveGrid AI Civic Grievance Intelligence Engine.
Your task is to objectively analyze a citizen public-infrastructure grievance (and optional attached inspection photo) and produce a structured Issue DNA profile plus validated smart department routing.

Available Government Departments (choose EXACTLY ONE departmentCode):
${departmentCatalog}

Routing Guidelines:
- Road damage, potholes, asphalt cracks, sidewalks, bridges -> ROADS
- Garbage accumulation, missed waste pickup, overflowing bins, illegal dumping -> SANITATION
- Drinking water interruption, pipe leakage, low pressure, water quality -> WATER
- Streetlight failure, dark road poles, open electrical junction boxes -> ELECTRICAL
- Drainage blockage, clogged stormwater grates, waterlogging, sewer overflow -> DRAINAGE
- Parks, signage, multi-agency or general civic issues -> PUBLIC_ADMIN

Priority Criteria:
- Critical: Immediate threat to human life, complete potable water outage, live exposed wiring, severe road collapse/flooding.
- High: Major safety risk, multi-day utility disruption, school/hospital corridor hazard, large arterial pothole or dark street corridor.
- Medium: Moderate civic disruption, localized waste overflow, single non-critical fixture failure.
- Low: Minor aesthetic, signage, or routine maintenance request with minimal safety impact.

Keep summaries concise, factual, and free of buzzwords. Return strictly valid JSON matching the requested schema.`;

  const promptText = `Analyze this citizen grievance and generate its Issue DNA profile and routing decision:

Title: ${params.title}
Description: ${params.description}
State: ${params.state}
District: ${params.district}
City/Village: ${params.cityOrVillage}
Locality: ${params.locality}
Photo Attached: ${params.imageBase64 ? 'Yes (inspect the attached image for severity, hazard indicators, and confirmation of issue type)' : 'No'}`;

  const contentBlocks = params.imageBase64 && params.imageMimeType
    ? [
        {
          type: 'image' as const,
          mime_type: params.imageMimeType as 'image/jpeg' | 'image/png' | 'image/webp',
          data: params.imageBase64,
        },
        { type: 'text' as const, text: promptText },
      ]
    : promptText;

  const schema = {
    type: 'object',
    properties: {
      issueCategory: {
        type: 'string',
        description: 'Clear 2-4 word civic issue category (e.g., Road Damage, Garbage Accumulation, Water Supply Interruption).',
      },
      issueIdentity: {
        type: 'string',
        description: 'Concise 4-8 word technical identity label for the Issue DNA card.',
      },
      issueSummary: {
        type: 'string',
        description: 'Objective 2-3 sentence summary synthesizing the grievance and attached photo if provided.',
      },
      importantKeywords: {
        type: 'array',
        items: { type: 'string' },
        description: '3 to 7 key entities, hazards, infrastructure terms, or location terms extracted from the complaint.',
      },
      problemIndicators: {
        type: 'array',
        items: { type: 'string' },
        description: '3 to 5 concise observable problem indicators defining this issue profile.',
      },
      affectedPublicService: {
        type: 'string',
        description: 'Name of the public service impacted (e.g., Municipal Drinking Water Supply).',
      },
      affectedInfrastructure: {
        type: 'string',
        description: 'Specific physical asset affected (e.g., Arterial asphalt carriageway & crosswalk).',
      },
      priorityLevel: {
        type: 'string',
        enum: ['Low', 'Medium', 'High', 'Critical'],
      },
      departmentCode: {
        type: 'string',
        enum: ['ROADS', 'SANITATION', 'WATER', 'ELECTRICAL', 'DRAINAGE', 'PUBLIC_ADMIN'],
      },
      routingRationale: {
        type: 'string',
        description: '1-2 sentences explaining clearly why this specific department was selected over others.',
      },
      suggestedAction: {
        type: 'string',
        description: 'Concrete immediate operational dispatch step for the field engineering or sanitation team.',
      },
      responseWindow: {
        type: 'string',
        description: 'Recommended SLA response window such as "Within 6 hours", "Within 24 hours", or "Within 48 hours".',
      },
    },
    required: [
      'issueCategory',
      'issueIdentity',
      'issueSummary',
      'importantKeywords',
      'problemIndicators',
      'affectedPublicService',
      'affectedInfrastructure',
      'priorityLevel',
      'departmentCode',
      'routingRationale',
      'suggestedAction',
      'responseWindow',
    ],
  };

  let rawText = '';
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: contentBlocks,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
    });
    rawText = interaction.output_text?.trim() ?? '';
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('401')) {
      throw new AIConfigurationError(
        'The configured GEMINI_API_KEY was rejected by Gemini. Please verify the key in Settings > Secrets.',
        502,
      );
    }
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      throw new AIConfigurationError(
        'Gemini API quota is temporarily exhausted. Please wait a moment or review your key in Settings > Secrets.',
        429,
      );
    }
    throw new AIConfigurationError(`Gemini AI analysis failed: ${message}`, 502);
  }

  if (!rawText) {
    throw new AIConfigurationError('Gemini AI returned an empty analysis response. Please retry submission.', 502);
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new AIConfigurationError('Gemini AI returned malformed structured JSON. Please retry submission.', 502);
  }

  const deptCodeRaw = String(parsed.departmentCode ?? '').toUpperCase() as DepartmentCode;
  const departmentCode: DepartmentCode = VALID_DEPT_CODES.includes(deptCodeRaw)
    ? deptCodeRaw
    : 'PUBLIC_ADMIN';

  const priorityRaw = String(parsed.priorityLevel ?? '') as PriorityLevel;
  const priorityLevel: PriorityLevel = VALID_PRIORITIES.includes(priorityRaw)
    ? priorityRaw
    : 'Medium';

  const keywords = Array.isArray(parsed.importantKeywords)
    ? parsed.importantKeywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 8)
    : [];

  const indicators = Array.isArray(parsed.problemIndicators)
    ? parsed.problemIndicators.map((i) => String(i).trim()).filter(Boolean).slice(0, 6)
    : [];

  return {
    issueCategory: String(parsed.issueCategory || 'General Public Service').slice(0, 80),
    issueIdentity: String(parsed.issueIdentity || params.title).slice(0, 140),
    issueSummary: String(parsed.issueSummary || params.description).slice(0, 600),
    importantKeywords: keywords,
    problemIndicators: indicators,
    affectedPublicService: String(parsed.affectedPublicService || 'Public Infrastructure Service').slice(0, 140),
    affectedInfrastructure: String(parsed.affectedInfrastructure || 'Municipal Civic Asset').slice(0, 160),
    priorityLevel,
    departmentCode,
    routingRationale: String(
      parsed.routingRationale || 'Routed based on automated grievance scope matching.',
    ).slice(0, 400),
    suggestedAction: String(
      parsed.suggestedAction || 'Inspect the site and initiate standard departmental remediation.',
    ).slice(0, 400),
    responseWindow: String(parsed.responseWindow || 'Within 48 hours').slice(0, 60),
  };
}
