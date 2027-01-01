import { env as defaultEnv } from '../../config/env.js';
import { recordAiCallLog } from '../analytics/analytics.service.js';
import { recordSystemLog } from '../../utils/systemTelemetry.js';

export const RUBRIC_MAX = {
  battingAndPositions: 30,
  bowling: 25,
  balance: 25,
  captaincyAndKeeping: 10,
  titleCeiling: 10,
};

export const RUBRIC_FIELDS = Object.keys(RUBRIC_MAX);

const SYSTEM_INSTRUCTION = [
  'You are a senior IPL T20 auction analyst and franchise head coach evaluating locked Playing XIs.',
  'Format: Standard 11 vs 11 IPL T20 league + playoffs on a neutral, balanced pitch. NO Impact Player rule.',
  '',
  'CORE EVALUATION MINDSET:',
  '- Judge EVERY player at their peak/prime T20/IPL impact (for established stars and retired legends, consider their career T20 record, strike rate/average/economy, wicket-taking threat, match-winning impact, and big-match pedigree/reputation).',
  '- Young / Emerging / Recently Broken-Out Players (e.g., teenage or low-cap players marked `emerging: true`, `uncapped: true`, or placed in `category: "MARQUEE"`): NEVER treat them as weak unknowns simply because they have fewer career matches or recent breakout fame. Respect their category tier and emerging status as high-upside modern T20 talent, while giving proven veterans a modest reliability/big-match edge where appropriate.',
  '- Proven T20 utility, stats, and team fit matter more than raw name fame. A messy XI of big names can and should trail a smarter, better-balanced XI.',
  '- Evaluate ONLY the 11 players provided per team. Never consider auction prices, remaining purse, bidding history, or bench players.',
  '',
  'MANDATORY TWO-STAGE PROCESS (do this strictly in order):',
  'STAGE 1 — EVALUATE EACH TEAM INDIVIDUALLY FIRST (`teamEvaluations`):',
  'For every single team, assess:',
  '1. Batting Unit & Order: Combine specialist batters + wicketkeeper + all-rounder batting depth. Review slot fit (1–2 openers, 3–5 top/middle order, 6–7 finishers/all-rounders, 8–11 bowlers & lower-order hitting). Factor in misplaced roles (e.g., specialist bowler in the top 5, pure opener stuck at #7–#8, or too many anchors lacking power hitters) proportionately alongside overall batting quality.',
  '2. Bowling Unit & Options: Combine frontline fast bowlers + spinners + genuine all-rounder bowling options. Consider total reliable 4-over options (fewer than 5 limits flexibility; 6+ varied options adds resilience), Powerplay seam threat, middle-overs spin/control, and death-overs reliability.',
  '3. All-Rounder Impact & Combination: Assess how crucially all-rounders unlock both batting depth and extra bowling overs, left/right batting variety, pace/spin mix, and overall tournament synergy.',
  '4. Captaincy, Vice-Captaincy & Wicketkeeping: Evaluate C/VC leadership, tactical composure, and designated WK glovework + batting value.',
  '5. Player Stats, Quality & Reputation: Consider overall proven IPL/T20 quality, match-winning X-factor, consistency, and playoff/final temperament (without blindly rewarding nostalgia).',
  '6. Expected Tournament Performance: Note 2–3 real strengths and 1–2 real weaknesses that shape how this XI will perform across a full IPL campaign.',
  '',
  'STAGE 2 — COMPARE ALL TEAMS & RANK (`rankings`):',
  'Only AFTER completing every team\'s Stage 1 assessment, compare all teams side-by-side and assign final scores out of 100 using clear, realistic scoring anchors:',
  '- battingAndPositions (0–30): combined batters + WK + AR batting depth, stats, and order fit [26–30 Elite | 22–25.9 Strong | 17–21.9 Average/Flawed | <17 Weak]',
  '- bowling (0–25): combined frontline bowlers + AR bowling options across PP/mid/death/spin [22–25 Elite | 18–21.9 Strong | 14–17.9 Thin | <14 Major gap]',
  '- balance (0–25): all-rounder glue, L/R combos, role clarity, tournament synergy [21–25 Seamless | 17–20.9 Good | 13–16.9 Unbalanced | <13 Poor fit]',
  '- captaincyAndKeeping (0–10): C/VC leadership + designated WK quality [8.5–10 Elite | 6.5–8.4 Solid | 4–6.4 Average | <4 Weak]',
  '- titleCeiling (0–10): X-factor, big-match temperament/reputation, realistic IPL title capability [8.5–10 Champion-grade | 6.5–8.4 Contender | 4–6.4 Mid-table | <4 Struggler]',
  '',
  'STRICT RULES:',
  '- Return ONLY valid JSON matching the requested schema, with `teamEvaluations` FIRST and `rankings` SECOND.',
  '- Rank ALL teams from 1 to N with ZERO ties: every team MUST have a unique integer rank (1..N) AND a distinct total score (use decimals to break close calls).',
  '- Use a realistic scoring spread where warranted rather than clustering every team tightly together.',
  '- Keep each `reason` crisp (1–2 sentences, ~30–45 words) highlighting the decisive strengths/weaknesses that determined its rank.',
  '- Mention ONLY players present in that exact team\'s 11-player list. Never invent or cross-mention players from other teams.',
  '- Do NOT generate awards, steal/overpay notes, or auction comments.',
].join('\n');

function round1(value) {
  return Math.round(value * 10) / 10;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function extractJsonObject(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI response is not a JSON object.');
  }
  return parsed;
}

/**
 * Builds the privacy-safe, minimal AI payload strictly from locked Playing XI slots.
 * Never includes prices, purse, bench players, usernames, emails, or full names of users.
 */
export function buildAiEvaluationPayload(eligibleTeams) {
  return eligibleTeams.map((team) => {
    const slots = [...(team.slots || [])].sort((a, b) => a.slotNumber - b.slotNumber);
    return {
      franchiseId: team.franchiseId,
      teamName: team.teamName,
      abbreviation: team.abbreviation,
      players: slots.map((slot) => {
        const tags = [];
        if (slot.isCaptain) tags.push('C');
        if (slot.isViceCaptain) tags.push('VC');
        if (slot.isWicketkeeper) tags.push('WK');
        return {
          slot: slot.slotNumber,
          name: slot.fullName,
          nat: slot.nationality,
          age: slot.age ?? null,
          category: slot.category || null,
          emerging: Boolean(slot.emerging),
          uncapped: Boolean(slot.uncapped),
          role: slot.primaryRole,
          secondaryRole: slot.secondaryRole || null,
          bat: slot.battingStyle || null,
          bowl: slot.bowlingStyle || null,
          tags,
        };
      }),
    };
  });
}

export function buildEvaluationPrompt(payloadTeams) {
  const teamCount = payloadTeams.length;
  return [
    `Stage 1: Evaluate each of these ${teamCount} locked IPL Playing XI team(s) individually in \`teamEvaluations\` (batting + AR depth & order, bowling + AR options, all-rounder impact & combinations, C/VC & WK, player stats/reputation, strengths, weaknesses).`,
    `Stage 2: After finishing every team's assessment, compare all teams side-by-side and rank them 1 to ${teamCount} in \`rankings\` with ZERO ties (distinct ranks AND distinct total scores using decimals).`,
    'Return JSON in this exact shape:',
    '{"teamEvaluations":[{"franchiseId":"<id>","battingNote":"...","bowlingNote":"...","allRounderAndBalanceNote":"...","strengths":["..."],"weaknesses":["..."]}],"rankings":[{"rank":1,"franchiseId":"<id>","subScores":{"battingAndPositions":26.5,"bowling":22.0,"balance":21.5,"captaincyAndKeeping":8.5,"titleCeiling":8.5},"reason":"1-2 crisp sentences (~30-45 words)."}]}',
    '',
    'Teams JSON:',
    JSON.stringify(payloadTeams),
  ].join('\n');
}

function buildGeminiResponseSchema() {
  return {
    type: 'OBJECT',
    properties: {
      teamEvaluations: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            franchiseId: { type: 'STRING' },
            battingNote: { type: 'STRING' },
            bowlingNote: { type: 'STRING' },
            allRounderAndBalanceNote: { type: 'STRING' },
            strengths: {
              type: 'ARRAY',
              items: { type: 'STRING' },
            },
            weaknesses: {
              type: 'ARRAY',
              items: { type: 'STRING' },
            },
          },
          required: [
            'franchiseId',
            'battingNote',
            'bowlingNote',
            'allRounderAndBalanceNote',
            'strengths',
            'weaknesses',
          ],
        },
      },
      rankings: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            rank: { type: 'INTEGER' },
            franchiseId: { type: 'STRING' },
            subScores: {
              type: 'OBJECT',
              properties: {
                battingAndPositions: { type: 'NUMBER' },
                bowling: { type: 'NUMBER' },
                balance: { type: 'NUMBER' },
                captaincyAndKeeping: { type: 'NUMBER' },
                titleCeiling: { type: 'NUMBER' },
              },
              required: RUBRIC_FIELDS,
            },
            reason: { type: 'STRING' },
          },
          required: ['rank', 'franchiseId', 'subScores', 'reason'],
        },
      },
    },
    required: ['teamEvaluations', 'rankings'],
  };
}

/**
 * Validates AI JSON strictly, clamps sub-scores, recomputes totalScore server-side,
 * and enforces strictly unique ranks 1..N without making any extra API call.
 */
export function validateAndNormalizeRankings(rawParsed, eligibleTeams) {
  const rawRankings = rawParsed?.rankings;
  if (!Array.isArray(rawRankings) || rawRankings.length !== eligibleTeams.length) {
    throw new Error(
      `Expected ${eligibleTeams.length} ranked team(s), received ${Array.isArray(rawRankings) ? rawRankings.length : 'non-array'}.`
    );
  }

  const teamById = new Map(eligibleTeams.map((t) => [t.franchiseId, t]));
  const seenIds = new Set();

  const normalized = rawRankings.map((entry) => {
    const franchiseId = String(entry?.franchiseId || '').trim();
    if (!franchiseId || !teamById.has(franchiseId)) {
      throw new Error(`Unknown franchiseId in AI response: "${franchiseId}".`);
    }
    if (seenIds.has(franchiseId)) {
      throw new Error(`Duplicate franchiseId in AI response: "${franchiseId}".`);
    }
    seenIds.add(franchiseId);

    const rawSub = entry?.subScores;
    if (!rawSub || typeof rawSub !== 'object') {
      throw new Error(`Missing subScores for franchiseId "${franchiseId}".`);
    }

    const subScores = {};
    let total = 0;
    for (const field of RUBRIC_FIELDS) {
      const value = Number(rawSub[field]);
      if (!Number.isFinite(value)) {
        throw new Error(`Invalid subScore "${field}" for franchiseId "${franchiseId}".`);
      }
      const clamped = round1(clamp(value, 0, RUBRIC_MAX[field]));
      subScores[field] = clamped;
      total += clamped;
    }

    const aiRankNum = Number(entry?.rank);
    const aiRank = Number.isFinite(aiRankNum) ? aiRankNum : eligibleTeams.length + 1;
    const rawReason = String(entry?.reason || '').replace(/\s+/g, ' ').trim();
    const reason =
      rawReason.slice(0, 350) ||
      'Evaluated on Playing XI batting order, bowling variety, role balance, and IPL title readiness.';

    const meta = teamById.get(franchiseId);
    return {
      franchiseId,
      teamName: meta.teamName,
      abbreviation: meta.abbreviation,
      teamColour: meta.teamColour,
      totalScore: round1(total),
      subScores,
      reason,
      _aiRank: aiRank,
    };
  });

  // Sort by recomputed totalScore desc; honor AI rank order if totals tie; deterministic fallback if both tie.
  normalized.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (a._aiRank !== b._aiRank) return a._aiRank - b._aiRank;
    const aCore = a.subScores.battingAndPositions + a.subScores.bowling;
    const bCore = b.subScores.battingAndPositions + b.subScores.bowling;
    if (bCore !== aCore) return bCore - aCore;
    if (b.subScores.balance !== a.subScores.balance) return b.subScores.balance - a.subScores.balance;
    return a.teamName.localeCompare(b.teamName);
  });

  return normalized.map(({ _aiRank, ...item }, idx) => ({
    rank: idx + 1,
    ...item,
  }));
}

async function callGeminiEvaluator(prompt, config, fetchImpl) {
  const apiKey = config.geminiApiKey;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  const model = config.geminiModel || 'gemini-3.5-flash-lite';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const response = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json',
        responseSchema: buildGeminiResponseSchema(),
      },
    }),
    signal: AbortSignal.timeout(config.aiEvaluationTimeoutMs || 30_000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini HTTP ${response.status}: ${errText.slice(0, 180)}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini returned empty candidate text.');
  }
  return {
    provider: 'gemini',
    model,
    parsed: extractJsonObject(text),
  };
}

async function callGroqEvaluator(prompt, config, fetchImpl) {
  const apiKey = config.groqApiKey;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured.');
  }
  const model = config.groqModel || 'openai/gpt-oss-120b';
  const url = 'https://api.groq.com/openai/v1/chat/completions';

  const response = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 4096,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_INSTRUCTION },
        { role: 'user', content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(config.aiEvaluationTimeoutMs || 30_000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Groq HTTP ${response.status}: ${errText.slice(0, 180)}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('Groq returned empty completion text.');
  }
  return {
    provider: 'groq',
    model,
    parsed: extractJsonObject(text),
  };
}

function isBattingRole(role) {
  return role === 'BATTER' || role === 'WICKETKEEPER' || role === 'ALL_ROUNDER';
}

function isBowlingRole(role) {
  return role === 'FAST_BOWLER' || role === 'SPINNER' || role === 'ALL_ROUNDER';
}

/**
 * Deterministic rule-based scorer used strictly as a last-resort fallback so a
 * room can never hang in EVALUATING if both free LLM APIs are unavailable.
 */
export function runDeterministicFallback(eligibleTeams) {
  const scored = eligibleTeams.map((team) => {
    const slots = [...(team.slots || [])].sort((a, b) => a.slotNumber - b.slotNumber);
    const topFive = slots.filter((s) => s.slotNumber <= 5);
    const openers = slots.filter((s) => s.slotNumber <= 2);
    const tail = slots.filter((s) => s.slotNumber >= 8);
    const finishers = slots.filter((s) => s.slotNumber === 6 || s.slotNumber === 7);

    const battingCount = slots.filter((s) => isBattingRole(s.primaryRole)).length;
    const pureBatTop5 = topFive.filter(
      (s) => s.primaryRole === 'BATTER' || s.primaryRole === 'WICKETKEEPER' || s.primaryRole === 'ALL_ROUNDER'
    ).length;
    const misplacedBowlersTop5 = topFive.filter(
      (s) => s.primaryRole === 'FAST_BOWLER' || s.primaryRole === 'SPINNER'
    ).length;
    const misplacedBattersTail = tail.filter(
      (s) => s.slotNumber >= 9 && (s.primaryRole === 'BATTER' || s.primaryRole === 'WICKETKEEPER')
    ).length;
    const openersFit = openers.filter(
      (s) => s.primaryRole === 'BATTER' || s.primaryRole === 'WICKETKEEPER' || s.primaryRole === 'ALL_ROUNDER'
    ).length;
    const finisherFit = finishers.filter(
      (s) => s.primaryRole === 'ALL_ROUNDER' || s.primaryRole === 'BATTER' || s.primaryRole === 'WICKETKEEPER'
    ).length;
    const battingAndPositions = round1(
      clamp(
        14 + battingCount * 1.1 + pureBatTop5 * 1.2 + openersFit * 0.9 + finisherFit * 0.7 - misplacedBowlersTop5 * 2.5 - misplacedBattersTail * 1.8,
        8,
        RUBRIC_MAX.battingAndPositions
      )
    );

    const paceCount = slots.filter((s) => s.primaryRole === 'FAST_BOWLER').length;
    const spinCount = slots.filter((s) => s.primaryRole === 'SPINNER').length;
    const arBowlers = slots.filter((s) => s.primaryRole === 'ALL_ROUNDER' && s.bowlingStyle).length;
    const totalBowlingOptions = paceCount + spinCount + arBowlers;
    const varietyBonus = (paceCount >= 2 ? 2.5 : paceCount * 1) + (spinCount >= 1 ? 2.5 : 0) + (spinCount >= 2 ? 1 : 0);
    const depthBonus = totalBowlingOptions >= 6 ? 2.8 : totalBowlingOptions === 5 ? 1.8 : -2;
    const bowling = round1(
      clamp(11.5 + paceCount * 1.2 + spinCount * 1.3 + arBowlers * 0.8 + varietyBonus + depthBonus, 6, RUBRIC_MAX.bowling)
    );

    const leftHands = slots.filter((s) => s.battingStyle === 'LEFT_HAND' && s.slotNumber <= 7).length;
    const rightHands = slots.filter((s) => s.battingStyle === 'RIGHT_HAND' && s.slotNumber <= 7).length;
    const lrComboBonus = leftHands >= 2 && rightHands >= 2 ? 2.5 : leftHands >= 1 && rightHands >= 1 ? 1.2 : 0;
    const arCount = slots.filter((s) => s.primaryRole === 'ALL_ROUNDER').length;
    const roleSpread = new Set(slots.map((s) => s.primaryRole)).size;
    const balance = round1(
      clamp(
        12 + roleSpread * 1.4 + Math.min(arCount, 3) * 1.2 + lrComboBonus - misplacedBowlersTop5 * 1.5 - misplacedBattersTail * 1.0,
        7,
        RUBRIC_MAX.balance
      )
    );

    const captain = slots.find((s) => s.isCaptain);
    const vc = slots.find((s) => s.isViceCaptain);
    const wk = slots.find((s) => s.isWicketkeeper);
    const wkFit = wk && (wk.primaryRole === 'WICKETKEEPER' || wk.secondaryRole === 'WICKETKEEPER') ? 2.8 : 1.0;
    const capFit = captain && (captain.slotNumber <= 7 || isBowlingRole(captain.primaryRole)) ? 1.8 : 1.0;
    const vcFit = vc && vc.playerId !== captain?.playerId ? 1.2 : 0.6;
    const captaincyAndKeeping = round1(clamp(3.2 + wkFit + capFit + vcFit, 3, RUBRIC_MAX.captaincyAndKeeping));

    const battingBowlingCore = battingAndPositions + bowling + balance;
    const titleCeiling = round1(clamp(3.5 + (battingBowlingCore / 80) * 5.8, 3.5, RUBRIC_MAX.titleCeiling));

    const capName = captain?.fullName || 'their captain';
    const strengthNote =
      totalBowlingOptions >= 6 && battingCount >= 7
        ? 'strong batting depth and six-plus bowling options'
        : totalBowlingOptions >= 5
          ? 'a workable five-bowler core'
          : 'batting weight but fewer frontline bowling options';
    const posNote =
      misplacedBowlersTop5 > 0 || misplacedBattersTail > 0
        ? 'though a few batting slots look slightly out of order'
        : 'with well-aligned batting slots';
    const reason = `Led by ${capName}, this XI brings ${strengthNote} ${posNote} in neutral IPL T20 conditions. (Baseline role-based score used while live AI was unavailable.)`;

    const subScores = {
      battingAndPositions,
      bowling,
      balance,
      captaincyAndKeeping,
      titleCeiling,
    };
    const totalScore = round1(
      subScores.battingAndPositions +
        subScores.bowling +
        subScores.balance +
        subScores.captaincyAndKeeping +
        subScores.titleCeiling
    );

    return {
      franchiseId: team.franchiseId,
      teamName: team.teamName,
      abbreviation: team.abbreviation,
      teamColour: team.teamColour,
      totalScore,
      subScores,
      reason,
      _bowlers: totalBowlingOptions,
    };
  });

  scored.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.subScores.battingAndPositions !== a.subScores.battingAndPositions) {
      return b.subScores.battingAndPositions - a.subScores.battingAndPositions;
    }
    if (b._bowlers !== a._bowlers) return b._bowlers - a._bowlers;
    return a.teamName.localeCompare(b.teamName);
  });

  return scored.map(({ _bowlers, ...item }, idx) => ({
    rank: idx + 1,
    ...item,
  }));
}

/**
 * Evaluates all eligible locked Playing XIs in ONE single API call:
 *   Gemini (primary) -> Groq (fallback #1) -> Deterministic scorer (fallback #2).
 */
export async function evaluateLockedTeams(eligibleTeams, options = {}) {
  if (!Array.isArray(eligibleTeams) || eligibleTeams.length === 0) {
    return {
      provider: 'fallback',
      model: 'none',
      rankings: [],
      errorMessage: null,
    };
  }

  const config = options.env || defaultEnv;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const payloadTeams = buildAiEvaluationPayload(eligibleTeams);
  const prompt = buildEvaluationPrompt(payloadTeams);
  const errors = [];

  // 1) Primary: Google Gemini API
  if (config.geminiApiKey) {
    const startMs = Date.now();
    try {
      const res = await callGeminiEvaluator(prompt, config, fetchImpl);
      const rankings = validateAndNormalizeRankings(res.parsed, eligibleTeams);
      void recordAiCallLog({
        provider: res.provider,
        model: res.model,
        status: 'SUCCESS',
        latencyMs: Date.now() - startMs,
        teamCount: eligibleTeams.length,
      });
      return { provider: res.provider, model: res.model, rankings, errorMessage: null };
    } catch (err) {
      const latencyMs = Date.now() - startMs;
      errors.push(`gemini: ${err.message}`);
      void recordAiCallLog({
        provider: 'gemini',
        model: config.geminiModel || 'gemini-2.5-flash',
        status: 'FAILED',
        latencyMs,
        teamCount: eligibleTeams.length,
        errorMessage: err.message,
      });
      recordSystemLog('warn', 'ai-eval', `Gemini evaluation failed: ${err.message}`);
    }
  } else {
    errors.push('gemini: key not set');
  }

  // 2) Fallback #1: Groq API
  if (config.groqApiKey) {
    const startMs = Date.now();
    try {
      const res = await callGroqEvaluator(prompt, config, fetchImpl);
      const rankings = validateAndNormalizeRankings(res.parsed, eligibleTeams);
      void recordAiCallLog({
        provider: res.provider,
        model: res.model,
        status: 'SUCCESS',
        latencyMs: Date.now() - startMs,
        teamCount: eligibleTeams.length,
      });
      return { provider: res.provider, model: res.model, rankings, errorMessage: null };
    } catch (err) {
      const latencyMs = Date.now() - startMs;
      errors.push(`groq: ${err.message}`);
      void recordAiCallLog({
        provider: 'groq',
        model: config.groqModel || 'llama-3.3-70b-versatile',
        status: 'FAILED',
        latencyMs,
        teamCount: eligibleTeams.length,
        errorMessage: err.message,
      });
      recordSystemLog('warn', 'ai-eval', `Groq evaluation failed: ${err.message}`);
    }
  } else {
    errors.push('groq: key not set');
  }

  // 3) Fallback #2: Deterministic role/position scorer (never hangs!)
  const fbStartMs = Date.now();
  const rankings = runDeterministicFallback(eligibleTeams);
  const errorText = errors.join(' | ').slice(0, 500);
  void recordAiCallLog({
    provider: 'fallback',
    model: 'deterministic-v1',
    status: 'FALLBACK',
    latencyMs: Date.now() - fbStartMs,
    teamCount: eligibleTeams.length,
    errorMessage: errorText,
  });
  recordSystemLog('warn', 'ai-eval', `Fallback scorer used (${errorText})`);
  return {
    provider: 'fallback',
    model: 'deterministic-v1',
    rankings,
    errorMessage: errorText,
  };
}
