import { tr } from '@/i18n';
import { getPaidByLabel } from '@/lib/categories';
import type {
  FamilySettings,
  SavingEntryDoc,
  TransactionDoc,
} from '@/types/budget';

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell, quoting special chars and neutralizing spreadsheet formula injection.
 */
export function escapeCsvCell(value: string): string {
  const neutralized = FORMULA_PREFIX_RE.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function formatKurusForCsv(amountKurus: number): string {
  return (amountKurus / 100).toFixed(2).replace('.', ',');
}

export function buildTransactionsCsv(
  transactions: TransactionDoc[],
  settings: FamilySettings
): string {
  const headers = [
    'Tarih',
    'Fatura Ayı',
    'Tür',
    'Tip',
    'Kategori',
    'Açıklama',
    'Kişi',
    'Tutar (TRY)',
    'Taksit',
  ];

  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date));
  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const tx of sorted) {
    const typeLabel =
      tx.type === 'income' ? tr.quickAdd.modes.income : tr.quickAdd.modes.expense;
    const natureLabel =
      tx.type === 'income'
        ? tr.transactions.incomeBadge
        : tx.nature === 'fixed'
          ? tr.transactions.fixedBadge
          : tr.transactions.variableBadge;
    const installmentLabel =
      tx.installmentIndex && tx.totalInstallments
        ? `${tx.installmentIndex}/${tx.totalInstallments}`
        : '';

    const row = [
      tx.date,
      tx.billingMonth,
      typeLabel,
      natureLabel,
      tr.categories[tx.category],
      tx.title,
      getPaidByLabel(tx.paidBy, settings),
      formatKurusForCsv(tx.amountKurus),
      installmentLabel,
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildSavingsCsv(
  savings: SavingEntryDoc[],
  settings: FamilySettings
): string {
  const headers = ['Tarih', 'İşlem', 'Varlık', 'Miktar', 'Sahip', 'Konum'];
  const sorted = [...savings].sort((a, b) => b.date.localeCompare(a.date));
  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const entry of sorted) {
    const row = [
      entry.date,
      entry.entryType === 'deposit' ? tr.wedding.deposit : tr.wedding.withdrawal,
      tr.assets[entry.assetType].label,
      String(entry.quantity).replace('.', ','),
      getPaidByLabel(entry.owner, settings),
      entry.location ?? '',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
