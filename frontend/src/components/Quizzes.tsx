"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Alert, Empty, Modal, Spinner } from "./ui";
import { api, fmtDate } from "@/lib/api";
import { useApi } from "@/lib/hooks";

type Attempt = { score: number; total: number; by?: string | null; at: string; answers?: Record<string, number | null> };
type StudentQuiz = { id: number; title: string; description?: string | null; audience: "students" | "accountability"; closes_at?: string | null; questions_count: number; open: boolean; attempt: Attempt | null };
type FullQuiz = Omit<StudentQuiz, "questions_count"> & { questions: { id: number; question: string; options: string[]; answer?: number }[] };

const AUD = { students: "For every student", accountability: "Accountability group quiz" };

export function StudentQuizzes() {
  const { data, loading } = useApi<StudentQuiz[]>("/me/quizzes");
  return (
    <div className="space-y-5">
      <div><h1 className="text-4xl font-bold uppercase text-wine">Quizzes</h1>
        <p className="text-muted">Quizzes for every student, and accountability group quizzes you answer together. One member submits for the accountability group.</p></div>
      {loading ? <Spinner /> : !data?.length ? <Empty>No quizzes yet.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2">{data.map((q) => (
          <Link key={q.id} href={`/dashboard/quizzes/${q.id}`} className="card block transition hover:-translate-y-0.5 hover:shadow-lg">
            <span className={`badge ${q.audience === "accountability" ? "bg-gold-light text-ink" : "bg-wine/10 text-wine"}`}>{q.audience === "accountability" ? "👥 " : "✍️ "}{AUD[q.audience]}</span>
            <h2 className="mt-3 font-display text-2xl font-bold uppercase text-wine">{q.title}</h2>
            <p className="text-sm text-muted">{q.questions_count} question{q.questions_count === 1 ? "" : "s"}{q.closes_at ? ` · closes ${fmtDate(q.closes_at)}` : ""}</p>
            <p className="mt-3 text-sm font-semibold">{q.attempt ? <span className="text-green-700">✓ {q.attempt.score}/{q.attempt.total}{q.audience === "accountability" && q.attempt.by ? ` · submitted by ${q.attempt.by}` : ""}</span>
              : q.open ? <span className="text-flame">Take the quiz →</span> : <span className="text-muted">Closed</span>}</p>
          </Link>))}</div>
      )}
    </div>
  );
}

export function TakeQuiz({ id }: { id: string }) {
  const { data: q, loading, reload, error } = useApi<FullQuiz>(`/me/quizzes/${id}`);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (error || !q) return <Alert>This quiz could not be found.</Alert>;
  const done = q.attempt;
  const answered = Object.keys(picks).length;

  async function submit() {
    if (answered < q!.questions.length && !confirm(`You have answered ${answered} of ${q!.questions.length}. Submit anyway?`)) return;
    setBusy(true); setErr(null);
    try { await api(`/me/quizzes/${id}`, { method: "POST", json: { answers: picks } }); reload(); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/dashboard/quizzes" className="text-sm text-wine hover:underline">← All quizzes</Link>
      <div><span className="badge bg-wine/10 text-wine">{AUD[q.audience]}</span>
        <h1 className="mt-2 text-4xl font-bold uppercase text-wine">{q.title}</h1>{q.description && <p className="mt-1 text-muted">{q.description}</p>}</div>
      {done && <div className="card flex items-center gap-4 bg-wine text-cream"><p className="font-display text-5xl font-bold">{done.score}/{done.total}</p>
        <p>{q.audience === "accountability" ? `Your accountability group's answers${done.by ? `, submitted by ${done.by}` : ""}.` : "Well done for taking the quiz."}</p></div>}
      {!done && q.audience === "accountability" && <Alert kind="info">Answer together as an accountability group. Only one member submits, for the whole group.</Alert>}
      <ol className="space-y-4">{q.questions.map((x, i) => {
        const mine = done ? done.answers?.[x.id] : picks[x.id];
        return (
          <li key={x.id} className="card">
            <p className="font-semibold">{i + 1}. {x.question}</p>
            <div className="mt-3 space-y-2">{x.options.map((o, j) => {
              const right = done && x.answer === j; const wrong = done && mine === j && x.answer !== undefined && x.answer !== j;
              return (
                <label key={j} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 ${right ? "border-green-600 bg-green-50" : wrong ? "border-red-400 bg-red-50" : mine === j ? "border-wine bg-wine/5" : "border-ink/10"}`}>
                  <input type="radio" name={`q${x.id}`} disabled={!!done || !q.open} checked={mine === j} onChange={() => setPicks((p) => ({ ...p, [x.id]: j }))} className="accent-wine" />
                  <span>{o}</span>{right && <span className="ml-auto text-xs font-semibold text-green-700">Correct answer</span>}</label>);
            })}</div>
          </li>);
      })}</ol>
      {err && <Alert>{err}</Alert>}
      {!done && (q.open ? <button onClick={submit} disabled={busy} className="btn-primary w-full">{busy ? "Submitting…" : `Submit${q.audience === "accountability" ? " for my accountability group" : ""}`}</button>
        : <Alert kind="info">This quiz is closed.</Alert>)}
    </div>
  );
}

/* ---------------------------- Group pastors & office ---------------------------- */

type ManagedQuiz = { id: number; title: string; description?: string | null; audience: "students" | "accountability"; student_group_id: number | null; group?: { name: string } | null;
  is_published: boolean; show_answers: boolean; opens_at?: string | null; closes_at?: string | null; questions_count: number; attempts_count: number; created_by?: number; creator?: { name: string } | null };
type Q = { question: string; options: string[]; answer: number };

export function QuizManager({ office }: { office: boolean }) {
  const { data, loading, reload } = useApi<ManagedQuiz[]>("/send/quizzes");
  const { data: opts } = useApi<{ groups: { id: number; name: string }[] }>("/send/options");
  const [edit, setEdit] = useState<number | "new" | null>(null);
  const [results, setResults] = useState<number | null>(null);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-4xl font-bold uppercase text-wine">Quizzes</h1>
          <p className="text-muted">{office ? "Quizzes for all students, or for one group." : "Quizzes for your group."} Accountability group quizzes take one answer per accountability group.</p></div>
        <button onClick={() => setEdit("new")} className="btn-primary">+ New quiz</button>
      </div>
      {loading ? <Spinner /> : !data?.length ? <Empty>No quizzes yet.</Empty> : (
        <div className="card overflow-x-auto p-0"><table className="table">
          <thead><tr><th>Quiz</th><th>For</th><th>Answers</th><th>Status</th><th /></tr></thead>
          <tbody>{data.map((q) => (
            <tr key={q.id}>
              <td><p className="font-semibold">{q.title}</p><p className="text-xs text-muted">{q.questions_count} questions{q.creator ? ` · by ${q.creator.name}` : ""}</p></td>
              <td>{q.audience === "accountability" ? "Accountability groups" : "Students"}<p className="text-xs text-muted">{q.group?.name ?? "All groups"}</p></td>
              <td>{q.attempts_count}</td>
              <td>{q.is_published ? <span className="badge bg-green-100 text-green-800">Published</span> : <span className="badge bg-zinc-200">Draft</span>}{q.closes_at && <p className="text-xs text-muted">closes {fmtDate(q.closes_at)}</p>}</td>
              <td className="whitespace-nowrap text-right"><button onClick={() => setResults(q.id)} className="mr-3 text-wine hover:underline">Results</button><button onClick={() => setEdit(q.id)} className="text-wine hover:underline">Edit</button></td>
            </tr>))}</tbody></table></div>
      )}
      {edit && <QuizEditor id={edit === "new" ? null : edit} office={office} groups={opts?.groups ?? []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {results && <QuizResults id={results} onClose={() => setResults(null)} />}
    </div>
  );
}

function QuizEditor({ id, office, groups, onClose, onSaved }: { id: number | null; office: boolean; groups: { id: number; name: string }[]; onClose: () => void; onSaved: () => void }) {
  const { data: existing, loading } = useApi<ManagedQuiz & { questions: Q[] }>(id ? `/send/quizzes/${id}` : null);
  if (id && (loading || !existing)) return <Modal title="Quiz" onClose={onClose}><Spinner /></Modal>;
  return <QuizForm initial={existing ?? null} office={office} groups={groups} onClose={onClose} onSaved={onSaved} />;
}

function QuizForm({ initial, office, groups, onClose, onSaved }: { initial: (ManagedQuiz & { questions: Q[] }) | null; office: boolean; groups: { id: number; name: string }[]; onClose: () => void; onSaved: () => void }) {
  const [qs, setQs] = useState<Q[]>(initial?.questions.map((q) => ({ question: q.question, options: q.options, answer: q.answer })) ?? [{ question: "", options: ["", ""], answer: 0 }]);
  const [err, setErr] = useState<string | null>(null);
  const locked = !!initial?.attempts_count;
  const setQ = (i: number, p: Partial<Q>) => setQs((x) => x.map((q, j) => (j === i ? { ...q, ...p } : q)));
  const local = (d?: string | null) => (d ? new Date(d).toISOString().slice(0, 16) : "");

  async function save(e: React.FormEvent<HTMLFormElement>, publish: boolean) {
    e.preventDefault(); setErr(null);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const json = { title: f.title, description: f.description || null, audience: f.audience, student_group_id: f.student_group_id ? Number(f.student_group_id) : null,
      closes_at: f.closes_at ? new Date(f.closes_at).toISOString() : null, is_published: publish, show_answers: f.show_answers === "on", questions: qs };
    try { await api(initial ? `/send/quizzes/${initial.id}` : "/send/quizzes", { method: initial ? "PUT" : "POST", json }); onSaved(); }
    catch (x) { setErr((x as Error).message); }
  }
  const publishing = useRef(true);
  return (
    <Modal title={initial ? "Edit quiz" : "New quiz"} onClose={onClose}>
      <form onSubmit={(e) => save(e, publishing.current)} className="space-y-4">
        <div><label className="label" htmlFor="qz-t">Title</label><input id="qz-t" name="title" required defaultValue={initial?.title} className="input" /></div>
        <div><label className="label" htmlFor="qz-d">Instructions (optional)</label><textarea id="qz-d" name="description" rows={2} defaultValue={initial?.description ?? ""} className="input" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="qz-a">Who answers</label><select id="qz-a" name="audience" defaultValue={initial?.audience ?? "students"} className="input">
            <option value="students">Every student</option><option value="accountability">Each accountability group (one answer)</option></select></div>
          <div><label className="label" htmlFor="qz-g">Group</label><select id="qz-g" name="student_group_id" defaultValue={initial?.student_group_id ?? (office ? "" : groups[0]?.id)} className="input" required={!office}>
            {office && <option value="">All groups</option>}{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
          <div><label className="label" htmlFor="qz-c">Closes (optional)</label><input id="qz-c" name="closes_at" type="datetime-local" defaultValue={local(initial?.closes_at)} className="input" /></div>
          <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="show_answers" defaultChecked={initial?.show_answers ?? true} className="accent-wine" />Show correct answers after submitting</label>
        </div>
        {locked && <Alert kind="info">Students have already answered, so the questions can no longer change.</Alert>}
        <ol className="space-y-3">{qs.map((q, i) => (
          <li key={i} className="rounded-xl border border-ink/10 p-3">
            <div className="flex gap-2"><input value={q.question} onChange={(e) => setQ(i, { question: e.target.value })} disabled={locked} required placeholder={`Question ${i + 1}`} className="input" aria-label={`Question ${i + 1}`} />
              {qs.length > 1 && !locked && <button type="button" onClick={() => setQs((x) => x.filter((_, j) => j !== i))} className="text-sm text-red-700" aria-label="Remove question">✕</button>}</div>
            <div className="mt-2 space-y-1.5">{q.options.map((o, j) => (
              <div key={j} className="flex items-center gap-2">
                <input type="radio" name={`ans${i}`} checked={q.answer === j} onChange={() => setQ(i, { answer: j })} disabled={locked} className="accent-wine" aria-label={`Option ${j + 1} is correct`} />
                <input value={o} onChange={(e) => setQ(i, { options: q.options.map((x, k) => (k === j ? e.target.value : x)) })} disabled={locked} required placeholder={`Option ${j + 1}`} className="input py-1.5" />
                {q.options.length > 2 && !locked && <button type="button" onClick={() => setQ(i, { options: q.options.filter((_, k) => k !== j), answer: q.answer >= j && q.answer > 0 ? q.answer - 1 : q.answer })} className="text-xs text-muted" aria-label="Remove option">✕</button>}
              </div>))}</div>
            {q.options.length < 6 && !locked && <button type="button" onClick={() => setQ(i, { options: [...q.options, ""] })} className="mt-2 text-sm text-wine hover:underline">+ Option</button>}
            <p className="mt-1 text-xs text-muted">Tick the circle beside the correct option.</p>
          </li>))}</ol>
        {!locked && <button type="button" onClick={() => setQs((x) => [...x, { question: "", options: ["", ""], answer: 0 }])} className="btn-ghost w-full">+ Add question</button>}
        {err && <Alert>{err}</Alert>}
        <div className="flex gap-2">
          <button onClick={() => { publishing.current = false; }} className="btn-ghost flex-1">Save as draft</button>
          <button onClick={() => { publishing.current = true; }} className="btn-primary flex-1">{initial?.is_published ? "Save" : "Publish to students"}</button>
        </div>
        {initial && <button type="button" onClick={async () => { if (confirm("Delete this quiz and all its answers?")) { await api(`/send/quizzes/${initial.id}`, { method: "DELETE" }); onSaved(); } }} className="text-sm text-red-700 hover:underline">Delete quiz</button>}
      </form>
    </Modal>
  );
}

function QuizResults({ id, onClose }: { id: number; onClose: () => void }) {
  const { data } = useApi<{ quiz: { title: string; audience: string; questions_count: number }; attempts: { id: number; by: string; score: number; total: number; at: string; accountability?: string | null }[] }>(`/send/quizzes/${id}/results`);
  return (
    <Modal title={data ? `Results: ${data.quiz.title}` : "Results"} onClose={onClose}>
      {!data ? <Spinner /> : !data.attempts.length ? <Empty>No answers yet.</Empty> : (
        <ul className="divide-y divide-ink/5 text-sm">{data.attempts.map((a) => (
          <li key={a.id} className="flex items-center justify-between py-2">
            <span><span className="font-semibold">{data.quiz.audience === "accountability" ? a.accountability : a.by}</span>{data.quiz.audience === "accountability" && <span className="block text-xs text-muted">submitted by {a.by}</span>}</span>
            <span className="font-display text-xl font-bold text-wine">{a.score}/{a.total}</span></li>))}</ul>
      )}
    </Modal>
  );
}
