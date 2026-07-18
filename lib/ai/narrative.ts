import "server-only";
import type { ReportData } from "@/lib/queries/reports";

/**
 * Drafts narrative sections from real, pre-aggregated data. The model is
 * given the numbers as structured JSON and instructed never to introduce
 * figures that aren't in that JSON — it writes the story, not the numbers.
 * Returns plain paragraphs (no markdown) ready to drop into the DOCX.
 */
export async function draftReportNarrative(
  data: ReportData
): Promise<{ executiveSummary: string; kpiNarrative: string; outlook: string }> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      executiveSummary: `During the reporting period, ${data.programName} served ${data.beneficiaryCounts.total} beneficiaries (${data.beneficiaryCounts.active} active), with ${data.newThisPeriod} newly onboarded.`,
      kpiNarrative:
        "KPI narrative unavailable — set ANTHROPIC_API_KEY to enable AI drafting.",
      outlook: "Outlook unavailable — set ANTHROPIC_API_KEY to enable AI drafting.",
    };
  }

  const prompt = `You are drafting sections of a quarterly donor report for an MSME development program. Use ONLY the data below — never invent, estimate, or round in a way that changes a figure. Write in plain, professional prose (no markdown, no headers, no bullet points — full paragraphs only). Each paragraph should be 2-4 sentences.

DATA:
${JSON.stringify(data, null, 2)}

Return a JSON object with exactly these three string fields, and nothing else:
{
  "executiveSummary": "2-3 sentences summarizing overall program status this period",
  "kpiNarrative": "a paragraph describing KPI performance against targets, referencing specific figures from the data",
  "outlook": "a short forward-looking paragraph, grounded only in what the data shows (e.g. growth trend, gaps to address) — do not promise future results"
}`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API error: ${res.status} ${await res.text()}`);
  }

  const json = await res.json();
  const text = json.content?.find((b: { type: string }) => b.type === "text")
    ?.text as string | undefined;

  if (!text) throw new Error("No text content returned from narrative model.");

  const cleaned = text.replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(cleaned);

  return {
    executiveSummary: parsed.executiveSummary ?? "",
    kpiNarrative: parsed.kpiNarrative ?? "",
    outlook: parsed.outlook ?? "",
  };
}
