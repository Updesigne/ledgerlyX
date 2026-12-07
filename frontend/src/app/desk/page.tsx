'use client';
import Link from 'next/link';

/* ─────────────────────────────────────────────
   Ledgerly Pitch Desk
   Four scrolling sections:
   1. The Problem
   2. What Ledgerly Does + Economics
   3. Investors & Capital Accounts
   4. Buyers & Assignment
   5. Confluence Pool & Pro-Rata Distribution
───────────────────────────────────────────── */

export default function DeskPage() {
  return (
    <div className="space-y-20 py-6 pb-24">

      {/* ── Page header ── */}
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs">
          <span className="flex h-2 w-2 rounded-full bg-accent animate-pulse" />
          Ledgerly Protocol — Pitch Desk
        </span>
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 leading-tight">
          Trade Finance,<br />
          <span className="text-slate-400 font-normal">on-chain and transparent.</span>
        </h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          An end-to-end protocol connecting suppliers, buyers, and capital providers
          through verifiable, discounted invoice financing on X Layer.
        </p>
        {/* Quick-jump nav */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          {[
            { label: 'The Problem', href: '#problem' },
            { label: 'The Solution', href: '#solution' },
            { label: 'Investors', href: '#investors' },
            { label: 'Buyers', href: '#buyers' },
            { label: 'Capital Pool', href: '#pool' },
          ].map(l => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-full border border-edge bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs hover:border-slate-300 hover:text-slate-900 transition"
            >
              {l.label}
            </a>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════
          SECTION 1 — THE PROBLEM
      ══════════════════════════════════════ */}
      <section id="problem" className="scroll-mt-24 space-y-8">
        <SectionLabel index="01" label="The Problem" color="bg-red-100 text-red-700 border-red-200" />

        <div className="grid md:grid-cols-2 gap-6 items-start">
          {/* Left — narrative */}
          <div className="space-y-5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 leading-snug">
              The supplier delivered.<br />
              <span className="text-slate-400 font-normal">The money hasn't.</span>
            </h2>
            <p className="text-sm text-slate-600 leading-loose">
              A supplier delivers goods to a buyer and issues an invoice for{' '}
              <span className="font-semibold text-slate-900">$25,000</span>. The buyer's payment
              terms are <span className="font-semibold text-slate-900">net 90</span> — the money
              arrives in 90 days. In the meantime, the supplier has already paid for materials,
              labour, and shipping. Their capital is locked in a receivable they cannot spend.
            </p>
            <p className="text-sm text-slate-600 leading-loose">
              This is the <span className="font-semibold text-red-600">cash-flow gap</span>,
              and it is the single most common reason small and mid-sized suppliers fail.
              They are profitable on paper and insolvent in practice. They cannot take the
              next order because they have no cash to buy the inputs, so they either turn
              down revenue or borrow at punitive rates.
            </p>
            <p className="text-sm text-slate-600 leading-loose">
              Banks are slow to underwrite, they price the{' '}
              <span className="italic">supplier's</span> credit — not the{' '}
              <span className="italic">buyer's</span> — and they demand paper that a
              mid-sized supplier does not have.
            </p>
            <div className="rounded-2xl border border-red-200/80 bg-red-50/60 p-4">
              <p className="text-sm font-semibold text-red-800">
                The buyer — often a large, creditworthy corporate — is not the risk.<br />
                <span className="font-normal text-red-700">The wait is the risk.</span>
              </p>
            </div>
          </div>

          {/* Right — visual timeline */}
          <div className="rounded-2xl border border-edge/80 bg-white/90 p-6 shadow-sm space-y-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Cash-flow Timeline</p>
            <div className="relative">
              {/* Timeline bar */}
              <div className="absolute left-4 top-3 bottom-3 w-px bg-slate-200" />
              <div className="space-y-6 pl-10">
                <TimelineItem
                  day="Day 0"
                  color="bg-slate-900"
                  title="Supplier delivers goods"
                  sub="Materials, labour & shipping already paid"
                  highlight
                />
                <TimelineItem
                  day="Day 0"
                  color="bg-orange-400"
                  title="Invoice issued — $25,000"
                  sub="Net 90 payment terms. Capital locked."
                />
                <TimelineItem
                  day="Day 30"
                  color="bg-red-400"
                  title="Supplier can't take new order"
                  sub="No cash. Turns down revenue or borrows at 20%+ APR."
                />
                <TimelineItem
                  day="Day 90"
                  color="bg-emerald-500"
                  title="Buyer pays — finally"
                  sub="$25,000 arrives. Supplier survived. Barely."
                />
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 mt-2">
              <p className="text-xs text-slate-500 leading-relaxed">
                <span className="font-semibold text-slate-700">90 days of locked capital</span> per invoice.
                At scale, this means suppliers leave millions on the table waiting for payments
                they have already earned.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════
          SECTION 2 — THE SOLUTION + ECONOMICS
      ══════════════════════════════════════ */}
      <section id="solution" className="scroll-mt-24 space-y-8">
        <SectionLabel index="02" label="What Ledgerly Does" color="bg-blue-100 text-blue-700 border-blue-200" />

        <div className="grid md:grid-cols-2 gap-6 items-start">
          <div className="space-y-5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 leading-snug">
              Ledgerly buys the invoice.<br />
              <span className="text-slate-400 font-normal">Today.</span>
            </h2>
            <p className="text-sm text-slate-600 leading-loose">
              The supplier uploads the invoice, the delivery evidence, and the buyer's
              confirmation. The platform verifies the underlying trade, prices the invoice
              at a discount that reflects the tenor and the buyer's creditworthiness, and{' '}
              <span className="font-semibold text-slate-900">pays the supplier today</span>.
            </p>
            <p className="text-sm text-slate-600 leading-loose">
              The supplier gets working capital immediately. The buyer still pays at day 90 —
              but now that payment goes to Ledgerly, not to the supplier who was waiting.
            </p>

            {/* Flow steps */}
            <div className="space-y-3 pt-2">
              {[
                { step: '1', label: 'Supplier submits invoice + delivery proof', icon: '📄' },
                { step: '2', label: 'Operator verifies the trade and issues a signed quote', icon: '✅' },
                { step: '3', label: 'Supplier accepts — assignment is recorded on-chain', icon: '🔗' },
                { step: '4', label: 'Investor capital funds the purchase price today', icon: '💰' },
                { step: '5', label: 'At day 90, buyer pays the protocol directly', icon: '🏦' },
              ].map(s => (
                <div key={s.step} className="flex items-start gap-3 rounded-xl border border-edge/60 bg-white/80 px-4 py-3 shadow-2xs">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white">{s.step}</span>
                  <span className="text-xs text-slate-700 leading-relaxed">{s.icon} {s.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Economics card */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-edge/80 bg-white/90 p-6 shadow-sm space-y-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">The Economics</p>
              <p className="text-xs text-slate-500 leading-relaxed">
                $25,000 invoice · 90-day maturity · Tier-2 buyer
              </p>
              <div className="divide-y divide-slate-100 rounded-xl border border-edge/60 overflow-hidden text-sm">
                <EconRow label="Invoice face value" value="$25,000.00" />
                <EconRow label="Origination fee (4%)" value="−$1,000.00" dim />
                <EconRow label="Discount (7% p.a. × 90/365)" value="−$431.51" dim />
                <EconRow label="Price paid to supplier today" value="$23,568.49" highlight />
                <EconRow label="Collected from buyer at day 90" value="$25,000.00" />
                <EconRow label="Gross return over 90 days" value="$1,431.51" success />
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">Return Profile</p>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Annualised Yield', value: '~5.74%' },
                  { label: 'Tenor', value: '90 days' },
                  { label: 'Risk Source', value: "Buyer's credit" },
                ].map(m => (
                  <div key={m.label} className="text-center">
                    <div className="text-base font-bold text-emerald-800">{m.value}</div>
                    <div className="text-[10px] font-medium text-emerald-600 mt-0.5">{m.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════
          SECTION 3 — INVESTORS & CAPITAL
      ══════════════════════════════════════ */}
      <section id="investors" className="scroll-mt-24 space-y-8">
        <SectionLabel index="03" label="Investors & Capital Accounts" color="bg-violet-100 text-violet-700 border-violet-200" />

        <div className="grid md:grid-cols-2 gap-6 items-start">
          <div className="space-y-5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 leading-snug">
              Capital with intent.<br />
              <span className="text-slate-400 font-normal">Deployed with precision.</span>
            </h2>
            <p className="text-sm text-slate-600 leading-loose">
              Investors open a <span className="font-semibold text-slate-900">Capital Account</span>{' '}
              and deposit mock-USDC into the protocol. This is not a passive fund — each investor
              sets their own <span className="font-semibold text-slate-900">risk policy</span>:
              maximum invoice size, maximum tenor, minimum buyer tier, and concentration limits
              per opportunity.
            </p>
            <p className="text-sm text-slate-600 leading-loose">
              When an invoice reaches the acquisition stage, the protocol draws from each
              capital account <span className="font-semibold text-slate-900">pro-rata</span> based
              on available balance. Funds move from <code className="mono bg-slate-100 px-1 rounded">available</code> →{' '}
              <code className="mono bg-slate-100 px-1 rounded">deployed</code> atomically on-chain.
            </p>
            <p className="text-sm text-slate-600 leading-loose">
              When the buyer repays at maturity, the face value flows back through the contract
              and each investor receives their proportional share directly into{' '}
              <code className="mono bg-slate-100 px-1 rounded">available</code> — ready to fund
              the next invoice without any manual action.
            </p>
          </div>

          {/* Capital account visual */}
          <div className="space-y-4">
            {/* Account card mock */}
            <div className="rounded-2xl border border-violet-200/80 bg-white/90 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-slate-500">0x7A3f…4C21</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">Capital Account</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-medium text-violet-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
                  Active
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-1">
                {[
                  { label: 'Available', value: '$6,573', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100' },
                  { label: 'Deployed', value: '$23,773', color: 'text-blue-700', bg: 'bg-blue-50 border-blue-100' },
                  { label: 'Reserved', value: '$0', color: 'text-slate-600', bg: 'bg-slate-50 border-slate-100' },
                ].map(b => (
                  <div key={b.label} className={`rounded-xl border p-3 ${b.bg}`}>
                    <div className={`text-base font-bold ${b.color}`}>{b.value}</div>
                    <div className="text-[10px] font-medium text-slate-500 mt-0.5">{b.label}</div>
                  </div>
                ))}
              </div>

              {/* Policy */}
              <div className="border-t border-slate-100 pt-3 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Risk Policy</p>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {[
                    { k: 'Max Invoice Size', v: '$50,000' },
                    { k: 'Max Tenor', v: '365 days' },
                    { k: 'Min Buyer Tier', v: 'Tier 2' },
                    { k: 'Max Per Opp.', v: '90% of pool' },
                  ].map(p => (
                    <div key={p.k} className="flex items-center justify-between rounded-lg border border-edge/60 bg-slate-50/60 px-2.5 py-1.5">
                      <span className="text-slate-500">{p.k}</span>
                      <span className="font-semibold text-slate-700">{p.v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Repayment cycle */}
            <div className="rounded-2xl border border-edge/80 bg-white/90 p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4">Capital Lifecycle</p>
              <div className="flex items-center gap-2 text-xs flex-wrap">
                {[
                  { label: 'Deposit', color: 'bg-slate-100 text-slate-700' },
                  { arrow: true },
                  { label: 'Available', color: 'bg-emerald-100 text-emerald-800' },
                  { arrow: true },
                  { label: 'Deployed', color: 'bg-blue-100 text-blue-800' },
                  { arrow: true },
                  { label: 'Repaid', color: 'bg-violet-100 text-violet-800' },
                  { arrow: true },
                  { label: 'Available ↺', color: 'bg-emerald-100 text-emerald-800 font-semibold' },
                ].map((item, i) =>
                  item.arrow
                    ? <span key={i} className="text-slate-300 font-bold">→</span>
                    : <span key={i} className={`rounded-full px-2.5 py-1 font-medium ${item.color}`}>{item.label}</span>
                )}
              </div>
              <p className="mt-3 text-xs text-slate-500 leading-relaxed">
                Capital recycles automatically — no withdrawal and re-deposit required.
                Each buyer repayment credits investors' available balance immediately on-chain.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════
          SECTION 4 — BUYERS & ASSIGNMENT
      ══════════════════════════════════════ */}
      <section id="buyers" className="scroll-mt-24 space-y-8">
        <SectionLabel index="04" label="Buyers & the Assignment Flow" color="bg-amber-100 text-amber-700 border-amber-200" />

        <div className="grid md:grid-cols-2 gap-6 items-start">
          {/* Visual flow first on this section */}
          <div className="order-2 md:order-1 space-y-4">

            {/* Path A — PO backed */}
            <div className="rounded-2xl border border-edge/80 bg-white/90 p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-mono font-medium text-amber-700">Path A</span>
                <span className="text-sm font-semibold text-slate-900">PO-Backed Financing</span>
              </div>
              <div className="space-y-2">
                {[
                  { actor: 'Supplier', action: 'Creates a Purchase Order', icon: '📋' },
                  { actor: 'Buyer', action: 'Confirms the PO on-chain', icon: '✅' },
                  { actor: 'Operator', action: 'Verifies & opens investment opportunity', icon: '🔍' },
                  { actor: 'Investors', action: 'Fund PO with capital (packing credit)', icon: '💵' },
                  { actor: 'Supplier', action: 'Delivers goods, submits invoice', icon: '📄' },
                  { actor: 'Buyer', action: 'Confirms invoice receipt', icon: '✅' },
                  { actor: 'Operator', action: 'Quotes & executes acquisition', icon: '⚡' },
                  { actor: 'Buyer', action: 'Pays $25,000 to Ledgerly at day 90', icon: '🏦' },
                ].map((s, i) => (
                  <div key={i} className="flex items-center gap-3 text-xs">
                    <span className={`w-16 shrink-0 font-medium ${
                      s.actor === 'Buyer' ? 'text-amber-600' :
                      s.actor === 'Supplier' ? 'text-blue-600' :
                      s.actor === 'Investor' || s.actor === 'Investors' ? 'text-violet-600' :
                      'text-slate-600'
                    }`}>{s.actor}</span>
                    <span className="text-slate-500">{s.icon} {s.action}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Path B — Direct */}
            <div className="rounded-2xl border border-edge/80 bg-white/90 p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-mono font-medium text-blue-700">Path B</span>
                <span className="text-sm font-semibold text-slate-900">Direct Invoice Discounting</span>
              </div>
              <div className="space-y-2">
                {[
                  { actor: 'Supplier', action: 'Submits invoice + delivery evidence', icon: '📄' },
                  { actor: 'Buyer', action: 'Confirms invoice on-chain', icon: '✅' },
                  { actor: 'Operator', action: 'Verifies, quotes, records assignment', icon: '📝' },
                  { actor: 'Supplier', action: 'Accepts quote & signs assignment', icon: '✍️' },
                  { actor: 'Buyer', action: 'Acknowledges re-routed payment on-chain', icon: '🔗' },
                  { actor: 'Investors', action: 'Capital funds purchase price today', icon: '💵' },
                  { actor: 'Buyer', action: 'Pays face value to Ledgerly at maturity', icon: '🏦' },
                ].map((s, i) => (
                  <div key={i} className="flex items-center gap-3 text-xs">
                    <span className={`w-16 shrink-0 font-medium ${
                      s.actor === 'Buyer' ? 'text-amber-600' :
                      s.actor === 'Supplier' ? 'text-blue-600' :
                      s.actor === 'Investor' || s.actor === 'Investors' ? 'text-violet-600' :
                      'text-slate-600'
                    }`}>{s.actor}</span>
                    <span className="text-slate-500">{s.icon} {s.action}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right — narrative */}
          <div className="order-1 md:order-2 space-y-5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 leading-snug">
              The buyer is the anchor.<br />
              <span className="text-slate-400 font-normal">Not the borrower.</span>
            </h2>
            <p className="text-sm text-slate-600 leading-loose">
              Suppliers have two routes to liquidity. In{' '}
              <span className="font-semibold text-slate-900">Path A</span>, a Purchase Order
              is created before goods ship. Investors fund the PO upfront — giving the supplier
              packing credit to purchase materials. Once goods are delivered and the invoice is
              issued, the PO facility is retired from the invoice purchase price.
            </p>
            <p className="text-sm text-slate-600 leading-loose">
              In <span className="font-semibold text-slate-900">Path B</span>, the supplier
              has already delivered and simply wants to monetise the receivable. They submit the
              invoice and delivery proof; the oracle prices it; investors fund it.
            </p>
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">Assignment Acknowledgement</p>
              <p className="text-sm text-amber-800 leading-relaxed">
                A critical step: the buyer must <span className="font-semibold">acknowledge on-chain</span>{' '}
                that their payment obligation has been assigned to Ledgerly. This is a binding,
                cryptographically signed instruction that re-routes the day-90 payment from the
                supplier's bank account to the protocol's collection address.
              </p>
              <p className="text-xs text-amber-700 leading-relaxed">
                The buyer's payment behaviour, credit tier, and acknowledgement are all stored
                immutably on X Layer — making the receivable fully transparent and auditable.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════
          SECTION 5 — CAPITAL POOL & PRO-RATA
      ══════════════════════════════════════ */}
      <section id="pool" className="scroll-mt-24 space-y-8">
        <SectionLabel index="05" label="Capital Pool & Pro-Rata Distribution" color="bg-emerald-100 text-emerald-700 border-emerald-200" />

        <div className="grid md:grid-cols-2 gap-6 items-start">
          <div className="space-y-5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 leading-snug">
              Many capital accounts.<br />
              <span className="text-slate-400 font-normal">One invoice. Shared proportionally.</span>
            </h2>
            <p className="text-sm text-slate-600 leading-loose">
              Ledgerly's capital pool is not a monolithic fund. It is a{' '}
              <span className="font-semibold text-slate-900">confluence of individual capital accounts</span>,
              each owned by a different investor with different balances and policies.
              When an invoice is ready for acquisition, the protocol computes each investor's
              proportional share of the purchase price based on their{' '}
              <span className="font-semibold text-slate-900">available balance</span> relative
              to the total pool.
            </p>
            <p className="text-sm text-slate-600 leading-loose">
              The allocation is calculated as:
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs text-slate-700 space-y-1">
              <div>share<sub>i</sub> = (available<sub>i</sub> / Σ available) × purchase_price</div>
              <div className="text-slate-400 pt-1">— computed on-chain, executed atomically</div>
            </div>
            <p className="text-sm text-slate-600 leading-loose">
              When the buyer repays at maturity, the same ratio is applied in reverse:
              each investor receives <span className="font-semibold text-slate-900">their share
              of the face value</span> credited directly to their capital account's{' '}
              <code className="mono bg-slate-100 px-1 rounded">available</code> balance.
              No withdrawal needed — the capital is immediately ready for the next opportunity.
            </p>
          </div>

          {/* Pool visualiser */}
          <div className="space-y-4">
            {/* Pool bars */}
            <div className="rounded-2xl border border-edge/80 bg-white/90 p-6 shadow-sm space-y-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Shared Pool — $45,000 Invoice</p>

              {/* Investors */}
              {[
                { name: '0x3f2a…9c1d', available: 15000, share: 50, color: 'bg-blue-500' },
                { name: '0x8b7e…2f40', available: 11000, share: 36.7, color: 'bg-violet-500' },
                { name: '0x5c1d…7a88', available: 4000, share: 13.3, color: 'bg-emerald-500' },
              ].map(inv => (
                <div key={inv.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-600">{inv.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">${inv.available.toLocaleString()}</span>
                      <span className="font-semibold text-slate-900">{inv.share}%</span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${inv.color}`}
                      style={{ width: `${inv.share}%` }}
                    />
                  </div>
                </div>
              ))}

              <div className="border-t border-slate-100 pt-4 grid grid-cols-3 text-center text-xs">
                <div>
                  <div className="font-bold text-slate-900">$30,000</div>
                  <div className="text-slate-400 mt-0.5">Total Available</div>
                </div>
                <div>
                  <div className="font-bold text-slate-900">$27,500</div>
                  <div className="text-slate-400 mt-0.5">Purchase Price</div>
                </div>
                <div>
                  <div className="font-bold text-emerald-700">3 Investors</div>
                  <div className="text-slate-400 mt-0.5">Co-funding</div>
                </div>
              </div>
            </div>

            {/* Distribution on repayment */}
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-5 shadow-sm space-y-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">Distribution at Day 90 — $45,000 collected</p>
              <div className="space-y-2">
                {[
                  { name: '0x3f2a…9c1d', pct: '50%', receives: '$22,500', color: 'bg-blue-500' },
                  { name: '0x8b7e…2f40', pct: '36.7%', receives: '$16,515', color: 'bg-violet-500' },
                  { name: '0x5c1d…7a88', pct: '13.3%', receives: '$5,985', color: 'bg-emerald-500' },
                ].map(inv => (
                  <div key={inv.name} className="flex items-center gap-3 rounded-xl border border-emerald-200/60 bg-white/80 px-3 py-2.5 text-xs">
                    <div className={`h-2.5 w-2.5 rounded-full shrink-0 ${inv.color}`} />
                    <span className="font-mono text-slate-600 flex-1">{inv.name}</span>
                    <span className="text-slate-400">{inv.pct}</span>
                    <span className="font-semibold text-emerald-800">+{inv.receives}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-emerald-700 leading-relaxed">
                All distributions are computed and executed atomically within a single
                on-chain transaction — no off-chain settlement, no manual reconciliation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA footer strip ── */}
      <section className="rounded-3xl border border-edge/90 bg-gradient-to-br from-slate-900 to-slate-800 p-10 text-center space-y-5 shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Get Started</p>
        <h2 className="text-2xl font-bold text-white">
          Ready to explore the protocol?
        </h2>
        <p className="text-sm text-slate-400 max-w-lg mx-auto leading-relaxed">
          Connect an X Layer wallet and start as a supplier, investor, or buyer.
          The operator console is open for verification and acquisition management.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {[
            { href: '/investor', label: 'Open Investor Portal', primary: true },
            { href: '/supplier', label: 'Supplier Workspace', primary: false },
            { href: '/buyer', label: 'Buyer Portal', primary: false },
            { href: '/operator', label: 'Operator Console', primary: false },
          ].map(l => (
            <Link
              key={l.href}
              href={l.href}
              className={l.primary
                ? 'inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-900 shadow-md hover:bg-slate-50 transition'
                : 'inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/60 px-4 py-2 text-sm font-medium text-slate-300 hover:border-slate-600 hover:text-white transition'}
            >
              {l.label}
            </Link>
          ))}
        </div>
      </section>

    </div>
  );
}

/* ── Helper components ── */

function SectionLabel({ index, label, color }: { index: string; label: string; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${color}`}>
        <span className="font-mono">{index}</span>
        {label}
      </span>
      <div className="flex-1 h-px bg-slate-100" />
    </div>
  );
}

function TimelineItem({
  day, color, title, sub, highlight,
}: {
  day: string; color: string; title: string; sub: string; highlight?: boolean;
}) {
  return (
    <div className="relative flex items-start gap-3">
      <div className={`absolute -left-6 mt-1 h-3 w-3 rounded-full border-2 border-white ${color} shadow-sm`} />
      <div>
        <span className={`text-[10px] font-mono font-medium ${highlight ? 'text-slate-900' : 'text-slate-400'}`}>{day}</span>
        <div className={`text-xs font-semibold mt-0.5 ${highlight ? 'text-slate-900' : 'text-slate-700'}`}>{title}</div>
        <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{sub}</div>
      </div>
    </div>
  );
}

function EconRow({
  label, value, dim, highlight, success,
}: {
  label: string; value: string; dim?: boolean; highlight?: boolean; success?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between px-4 py-2.5 text-sm ${
      highlight ? 'bg-slate-50' : success ? 'bg-emerald-50' : 'bg-white'
    }`}>
      <span className={dim ? 'text-slate-400' : highlight ? 'font-semibold text-slate-700' : success ? 'font-semibold text-emerald-700' : 'text-slate-600'}>
        {label}
      </span>
      <span className={`font-mono font-semibold ${
        dim ? 'text-slate-400' : highlight ? 'text-slate-900' : success ? 'text-emerald-700' : 'text-slate-700'
      }`}>
        {value}
      </span>
    </div>
  );
}
