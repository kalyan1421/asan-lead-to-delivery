import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';

export interface SowInput {
  version: number;
  deal: { title: string; type: string; sowAmount: number | null };
  client: {
    companyName: string;
    pocName: string | null;
    pocEmail: string | null;
    address: string | null;
  };
  scopeItems: string[];
  timeline?: string;
  paymentTerms?: string;
  notes?: string;
}

const BRAND = '2563EB';

function inr(amount: number | null): string {
  if (amount == null) return 'To be finalised';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function heading(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 120 },
    children: [new TextRun({ text, color: BRAND, bold: true })],
  });
}

function labelled(label: string, value: string): Paragraph {
  return new Paragraph({
    spacing: { after: 60 },
    children: [
      new TextRun({ text: `${label}: `, bold: true }),
      new TextRun({ text: value }),
    ],
  });
}

const DEFAULT_CLAUSES = [
  'This Statement of Work is governed by the master services understanding between the parties.',
  'Any change in scope will be handled via a written change request and may affect timeline and cost.',
  'All deliverables and source materials remain confidential between Asan Innovators and the Client.',
  'Intellectual property transfers to the Client upon receipt of full and final payment.',
];

/** Build a branded Asan Innovators SOW as a .docx buffer. */
export async function buildSowDocx(input: SowInput): Promise<Buffer> {
  const { deal, client } = input;
  const today = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const scope = input.scopeItems.length
    ? input.scopeItems
    : [
        deal.type === 'TECH'
          ? 'End-to-end design, development and deployment as per the agreed product scope.'
          : 'Digital-marketing engagement covering the agreed channels, creatives and reporting.',
      ];

  const doc = new Document({
    creator: 'Asan Innovators',
    title: `SOW — ${deal.title}`,
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: 'ASAN INNOVATORS', bold: true, size: 40, color: BRAND }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [
              new TextRun({ text: 'Building Beyond Boundaries', italics: true, size: 20 }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: 'Statement of Work', bold: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [
              new TextRun({ text: `Version ${input.version}  ·  ${today}`, size: 18 }),
            ],
          }),

          heading('Client'),
          labelled('Company', client.companyName),
          labelled('Point of contact', client.pocName ?? '—'),
          labelled('Email', client.pocEmail ?? '—'),
          labelled('Address', client.address ?? '—'),

          heading('Engagement'),
          labelled('Title', deal.title),
          labelled('Type', deal.type === 'TECH' ? 'Technology' : 'Digital Marketing'),

          heading('Scope of Work'),
          ...scope.map(
            (s) =>
              new Paragraph({
                bullet: { level: 0 },
                spacing: { after: 60 },
                children: [new TextRun(s)],
              }),
          ),

          heading('Timeline'),
          new Paragraph({
            children: [new TextRun(input.timeline ?? 'As mutually agreed during kickoff.')],
          }),

          heading('Commercials'),
          labelled('SOW value', inr(deal.sowAmount)),
          labelled(
            'Payment terms',
            input.paymentTerms ?? '40% advance, 40% on milestone delivery, 20% on completion.',
          ),

          heading('Standard Terms'),
          ...DEFAULT_CLAUSES.map(
            (c) =>
              new Paragraph({
                bullet: { level: 0 },
                spacing: { after: 60 },
                children: [new TextRun(c)],
              }),
          ),

          ...(input.notes
            ? [heading('Notes'), new Paragraph({ children: [new TextRun(input.notes)] })]
            : []),

          heading('Acceptance'),
          new Paragraph({
            spacing: { before: 240 },
            children: [new TextRun('For Asan Innovators: ____________________________')],
          }),
          new Paragraph({
            spacing: { before: 240 },
            children: [
              new TextRun(`For ${client.companyName}: ____________________________`),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
