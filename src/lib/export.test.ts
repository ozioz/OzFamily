import { describe, expect, it } from 'vitest';
import {
  buildSavingsCsv,
  buildTransactionsCsv,
  escapeCsvCell,
} from '@/lib/export';
import type {
  FamilySettings,
  SavingEntryDoc,
  TransactionDoc,
} from '@/types/budget';

const SETTINGS: FamilySettings = {
  partner1Name: 'Oğuzhan',
  partner2Name: 'İlayda',
  activePartner: 'partner_1',
};

describe('escapeCsvCell', () => {
  it('neutralizes spreadsheet formula injection prefixes', () => {
    expect(escapeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(escapeCsvCell('+1234')).toBe("'+1234");
    expect(escapeCsvCell('-1234')).toBe("'-1234");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('quotes cells containing commas, quotes, or newlines', () => {
    expect(escapeCsvCell('Migros, Kadıköy')).toBe('"Migros, Kadıköy"');
    expect(escapeCsvCell('Say "Merhaba"')).toBe('"Say ""Merhaba"""');
  });
});

describe('buildTransactionsCsv', () => {
  it('includes UTF-8 BOM and Turkish fields formatted for Excel', () => {
    const txs: TransactionDoc[] = [
      {
        id: 't1',
        type: 'expense',
        nature: 'variable',
        category: 'grocery',
        title: 'Migros, Şişli',
        amountKurus: 125050,
        paidBy: 'partner_2',
        billingMonth: '2026-12',
        date: '2026-12-18',
        installmentPlanId: null,
        installmentIndex: null,
        totalInstallments: null,
        createdBy: 'u2',
        createdAt: 1,
      },
    ];

    const csv = buildTransactionsCsv(txs, SETTINGS);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Tarih,Fatura Ayı,Tür');
    expect(csv).toContain('"Migros, Şişli"');
    expect(csv).toContain('İlayda');
    expect(csv).toContain('"1250,50"');
  });
});

describe('buildSavingsCsv', () => {
  it('includes UTF-8 BOM and multi-currency saving rows', () => {
    const savings: SavingEntryDoc[] = [
      {
        id: 's1',
        assetType: 'XAU_GRAM',
        quantity: 5.25,
        entryType: 'deposit',
        owner: 'shared',
        location: 'Altın Hesabı',
        date: '2026-12-18',
        createdBy: 'u1',
        createdAt: 1,
      },
    ];

    const csv = buildSavingsCsv(savings, SETTINGS);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Gram Altın');
    expect(csv).toContain('"5,25"');
    expect(csv).toContain('Altın Hesabı');
  });
});
