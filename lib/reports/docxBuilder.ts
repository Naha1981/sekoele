import "server-only";
import {
  Document,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ShadingType,
  BorderStyle,
  AlignmentType,
  Packer,
} from "docx";
import type { ReportData } from "@/lib/queries/reports";

const TABLE_WIDTH_DXA = 9000;

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function kpiTable(data: ReportData): Table {
  const colWidths = [3200, 1800, 1800, 2200];
  const headerCells = ["Indicator", "Average", "Target", "Records"].map(
    (text, i) =>
      new TableCell({
        width: { size: colWidths[i], type: WidthType.DXA },
        shading: { type: ShadingType.CLEAR, fill: "0B3B2E" },
        children: [
          new Paragraph({
            children: [
              new TextRun({ text, bold: true, color: "FFFFFF", size: 20 }),
            ],
          }),
        ],
      })
  );

  const rows = [new TableRow({ children: headerCells })];

  for (const kpi of data.kpiSummaries) {
    rows.push(
      new TableRow({
        children: [
          new TableCell({
            width: { size: colWidths[0], type: WidthType.DXA },
            children: [new Paragraph(kpi.label)],
          }),
          new TableCell({
            width: { size: colWidths[1], type: WidthType.DXA },
            children: [
              new Paragraph(`${kpi.average.toFixed(1)} ${kpi.unit ?? ""}`),
            ],
          }),
          new TableCell({
            width: { size: colWidths[2], type: WidthType.DXA },
            children: [
              new Paragraph(kpi.target != null ? String(kpi.target) : "—"),
            ],
          }),
          new TableCell({
            width: { size: colWidths[3], type: WidthType.DXA },
            children: [new Paragraph(String(kpi.recordCount))],
          }),
        ],
      })
    );
  }

  return new Table({
    width: { size: TABLE_WIDTH_DXA, type: WidthType.DXA },
    columnWidths: colWidths,
    rows,
  });
}

function ruleParagraph(): Paragraph {
  return new Paragraph({
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: "C9A227" },
    },
    spacing: { after: 200 },
  });
}

export async function buildDonorReportDocx(
  data: ReportData,
  narrative: { executiveSummary: string; kpiNarrative: string; outlook: string }
): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        properties: {
          page: { size: { width: 11906, height: 16838 } }, // A4
        },
        children: [
          new Paragraph({
            heading: HeadingLevel.TITLE,
            children: [new TextRun({ text: data.programName })],
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: `${data.tenantName} — Quarterly Program Report`,
                italics: true,
                color: "555555",
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 300 },
            children: [
              new TextRun({
                text: `Reporting period: ${fmtDate(data.periodStart)} – ${fmtDate(data.periodEnd)}`,
                size: 20,
                color: "777777",
              }),
            ],
          }),
          ruleParagraph(),

          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun("Executive Summary")],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [new TextRun(narrative.executiveSummary)],
          }),

          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun("Beneficiary Overview")],
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun(
                `Total beneficiaries: ${data.beneficiaryCounts.total} (Active: ${data.beneficiaryCounts.active}, Pending onboarding: ${data.beneficiaryCounts.pending}). New this period: ${data.newThisPeriod}.`
              ),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun(
                `Geographic distribution: ${data.districtBreakdown
                  .map((d) => `${d.district ?? "Unspecified"} (${d.count})`)
                  .join(", ")}.`
              ),
            ],
          }),

          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun("KPI Performance")],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [new TextRun(narrative.kpiNarrative)],
          }),
          kpiTable(data),
          new Paragraph({ spacing: { after: 200 } }),

          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun("Financial Activity")],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun(
                `Total sales logged: M${data.financials.totalSales.toLocaleString()}. Total expenses logged: M${data.financials.totalExpenses.toLocaleString()}. Net: M${(
                  data.financials.totalSales - data.financials.totalExpenses
                ).toLocaleString()}.`
              ),
            ],
          }),

          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun("Outlook")],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [new TextRun(narrative.outlook)],
          }),

          ruleParagraph(),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: "Generated by Sekoele — every figure in this report is traceable to platform data.",
                size: 16,
                color: "999999",
                italics: true,
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
