import { useMemo, useState } from 'react';
import { Download, Plus, Trash2, Wand2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CompanyProfile, CompanyWorkspaceData, ExpenseRecord } from '../shared/types.ts';
import { generateAiContent } from '../utils/api.ts';
import { createId, formatDate, formatPln, getCompanyContext } from '../utils/storage.ts';
import { downloadCsv } from '../utils/exportImport.ts';
import {
  Button,
  Card,
  Field,
  Input,
  Modal,
  SectionHeader,
} from './ui.tsx';

interface AnalyticsModuleProps {
  company: CompanyProfile;
  workspace: CompanyWorkspaceData;
  globalEmergencyStop: boolean;
  onAddExpense: (expense: ExpenseRecord) => void;
  onDeleteExpense: (expenseId: string) => void;
  onIncrementAiUsage: () => void;
}

export function AnalyticsModule({
  company,
  workspace,
  globalEmergencyStop,
  onAddExpense,
  onDeleteExpense,
  onIncrementAiUsage,
}: AnalyticsModuleProps) {
  const [expenseModal, setExpenseModal] = useState(false);
  const [expCategory, setExpCategory] = useState('Operacyjne');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [report, setReport] = useState('');
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');

  const metrics = useMemo(() => {
    const validOrders = workspace.orders.filter((o) => o.status !== 'anulowane');
    const revenue = validOrders.reduce((s, o) => s + o.totalGrossPln, 0);
    const orderCosts = validOrders.reduce((s, o) => s + o.costPln, 0);
    const operatingCosts = workspace.expenses.reduce((s, e) => s + e.amountPln, 0);
    const totalCosts = orderCosts + operatingCosts;
    const netResult = revenue - totalCosts;
    const marketingSpent = workspace.campaigns.reduce((s, c) => s + c.spentPln, 0);
    const totalLeads = workspace.campaigns.reduce((s, c) => s + c.leadsCount, 0);
    const automationRuns = workspace.automations.reduce((s, a) => s + a.runsCount, 0);
    return { revenue, orderCosts, operatingCosts, totalCosts, netResult, marketingSpent, totalLeads, automationRuns };
  }, [workspace]);

  const financeChartData = [
    { name: 'Przychód', kwota: metrics.revenue },
    { name: 'Koszty zamówień', kwota: metrics.orderCosts },
    { name: 'Koszty stałe', kwota: metrics.operatingCosts },
    { name: 'Wynik', kwota: metrics.netResult },
  ];

  const funnelChartData = [
    { name: 'Nowa', liczba: workspace.deals.filter((d) => d.stage === 'nowa').length },
    { name: 'Kontakt', liczba: workspace.deals.filter((d) => d.stage === 'kontakt').length },
    { name: 'Oferta', liczba: workspace.deals.filter((d) => d.stage === 'oferta').length },
    { name: 'Negocjacje', liczba: workspace.deals.filter((d) => d.stage === 'negocjacje').length },
    { name: 'Wygrana', liczba: workspace.deals.filter((d) => d.stage === 'wygrana').length },
  ];

  function submitExpense(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(expAmount.replace(',', '.'));
    if (!expDesc.trim() || !Number.isFinite(amount) || amount <= 0) return;
    onAddExpense({
      id: createId('exp'),
      companyId: company.id,
      category: expCategory.trim() || 'Operacyjne',
      description: expDesc.trim(),
      amountPln: amount,
      date: expDate,
      createdAt: new Date().toISOString(),
    });
    setExpDesc('');
    setExpAmount('');
    setExpenseModal(false);
  }

  async function generateReport() {
    if (company.emergencyStop || globalEmergencyStop) {
      setReportError('Zatrzymanie awaryjne AI jest aktywne.');
      return;
    }
    setReportError('');
    setReportLoading(true);
    try {
      const res = await generateAiContent({
        agentId: 'analytics',
        taskType: 'analytics_report',
        brief: 'Przygotuj raport zarządczy obejmujący przychody, koszty, wynik, skuteczność marketingu, aktywność CRM oraz wykonanie automatyzacji.',
        companyContext: getCompanyContext(company, workspace),
      });
      setReport(res.text);
      onIncrementAiUsage();
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Nie udało się wygenerować raportu.');
    } finally {
      setReportLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Analityka i raporty"
        description="Wskaźniki liczone wyłącznie na podstawie rzeczywistych zamówień, kosztów, kampanii i zdarzeń zapisanych w firmie."
        actions={
          <>
            {workspace.expenses.length > 0 && (
              <Button
                variant="ghost"
                onClick={() =>
                  downloadCsv(
                    `biznespilot-koszty-${company.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`,
                    ['Data', 'Kategoria', 'Opis', 'Kwota (PLN)'],
                    workspace.expenses.map((e) => [e.date, e.category, e.description, e.amountPln.toFixed(2)])
                  )
                }
              >
                <Download className="w-4 h-4" />
                Koszty CSV
              </Button>
            )}
            <Button variant="secondary" onClick={() => setExpenseModal(true)}>
              <Plus className="w-4 h-4" />
              Dodaj koszt
            </Button>
            <Button onClick={generateReport} disabled={reportLoading}>
              <Wand2 className="w-4 h-4" />
              {reportLoading ? 'Analizowanie…' : 'Raport Agenta Analityki'}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Przychody brutto</p>
          <p className="mt-2 font-mono tabular-nums text-[24px] font-semibold text-[#17181C]">
            {formatPln(metrics.revenue)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Koszty łącznie</p>
          <p className="mt-2 font-mono tabular-nums text-[24px] font-semibold text-[#17181C]">
            {formatPln(metrics.totalCosts)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Wynik szacunkowy</p>
          <p
            className={`mt-2 font-mono tabular-nums text-[24px] font-semibold ${
              metrics.netResult < 0 ? 'text-[#B91C1C]' : 'text-[#17181C]'
            }`}
          >
            {formatPln(metrics.netResult)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-[12px] text-[#646872]">Uruchomienia automatyzacji</p>
          <p className="mt-2 font-mono tabular-nums text-[24px] font-semibold text-[#17181C]">
            {metrics.automationRuns}
          </p>
        </Card>
      </div>

      {reportError && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B]">
          {reportError}
        </div>
      )}

      {report && (
        <Card className="p-6">
          <h2 className="text-[16px] font-semibold text-[#17181C] pb-3 border-b border-[#E4E6EA]">
            Raport wygenerowany przez Agenta Analityki
          </h2>
          <p className="mt-4 text-[14px] text-[#4A4F5A] whitespace-pre-wrap leading-relaxed">
            {report}
          </p>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="text-[16px] font-semibold text-[#17181C] mb-4">
            Zestawienie przychodów i kosztów (PLN)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financeChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E6EA" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#646872' }} />
                <YAxis tick={{ fontSize: 12, fill: '#646872' }} />
                <Tooltip
                  formatter={(value) => formatPln(Number(value))}
                  contentStyle={{ borderColor: '#E4E6EA', borderRadius: 8, fontSize: 13 }}
                />
                <Bar dataKey="kwota" fill="#17181C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-[16px] font-semibold text-[#17181C] mb-4">
            Rozkład szans w lejku sprzedaży
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E6EA" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#646872' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#646872' }} />
                <Tooltip
                  contentStyle={{ borderColor: '#E4E6EA', borderRadius: 8, fontSize: 13 }}
                />
                <Bar dataKey="liczba" fill="#B91C1C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="text-[16px] font-semibold text-[#17181C] pb-3 border-b border-[#E4E6EA]">
          Rejestr kosztów operacyjnych ({workspace.expenses.length})
        </h2>
        {workspace.expenses.length === 0 ? (
          <p className="py-5 text-[13px] text-[#646872]">
            Brak zapisanych kosztów operacyjnych. Dodaj faktury lub wydatki, aby obliczyć realny wynik firmy.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E6EA] text-[12px] text-[#646872]">
                  <th className="py-2.5 pr-4 font-medium">Data</th>
                  <th className="py-2.5 pr-4 font-medium">Kategoria</th>
                  <th className="py-2.5 pr-4 font-medium">Opis</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Kwota</th>
                  <th className="py-2.5 text-right font-medium w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EA] text-[14px]">
                {workspace.expenses.map((exp) => (
                  <tr key={exp.id}>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[13px] text-[#646872]">
                      {formatDate(exp.date)}
                    </td>
                    <td className="py-2.5 pr-4 text-[13px] text-[#4A4F5A]">{exp.category}</td>
                    <td className="py-2.5 pr-4 text-[#17181C]">{exp.description}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-[13px] text-[#17181C]">
                      {formatPln(exp.amountPln)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteExpense(exp.id)}
                        aria-label="Usuń koszt"
                        className="p-1.5 rounded-lg text-[#646872] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={expenseModal} title="Dodaj koszt operacyjny" onClose={() => setExpenseModal(false)}>
        <form onSubmit={submitExpense} className="space-y-4">
          <Field label="Kategoria">
            <Input value={expCategory} onChange={(e) => setExpCategory(e.target.value)} placeholder="np. Marketing, Paliwo, Biuro" />
          </Field>
          <Field label="Opis *">
            <Input required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Kwota (zł) *">
              <Input required value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Data">
              <Input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setExpenseModal(false)}>Anuluj</Button>
            <Button type="submit">Zapisz koszt</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
