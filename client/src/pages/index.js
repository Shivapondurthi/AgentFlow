import { useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { Bot, GitBranch, ShieldCheck, Zap } from 'lucide-react';
import useAuthStore from '@/store/authStore';

const FEATURES = [
  {
    icon: Bot,
    title: 'Multi-Agent Orchestration',
    body: 'Planner, execution, validation, recovery, and monitoring agents cooperate on every run.',
  },
  {
    icon: GitBranch,
    title: 'Visual Workflow Canvas',
    body: 'Prompts materialize into drag-and-drop graphs with animated edges on React Flow.',
  },
  {
    icon: Zap,
    title: 'Real-Time Execution',
    body: 'Every agent step streams live to your browser as a color-coded timeline.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Integrations',
    body: 'Gmail, Slack, Discord, and Google Sheets connected over OAuth with encrypted tokens.',
  },
];

export default function Home() {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (token) router.replace('/dashboard');
  }, [token, router]);

  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">AF</span>
          <span className="font-semibold">Agentflow</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login" className="btn-secondary">Log in</Link>
          <Link href="/register" className="btn-primary">Get started</Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-20 text-center">
        <p className="badge bg-brand-50 text-brand-700">Agentic AI Automation Platform</p>
        <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-bold tracking-tight md:text-5xl">
          Describe an automation. Watch it become a workflow.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-600">
          Agentflow turns plain English into executable visual workflows, runs them through a
          cooperating agent chain, and streams every step live — close to n8n or Zapier, with an
          explicit agentic execution layer.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link href="/register" className="btn-primary px-6 py-2.5">Create free account</Link>
          <Link href="/login" className="btn-secondary px-6 py-2.5">Log in</Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 pb-20 sm:grid-cols-2">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="card p-6">
            <Icon className="text-brand-600" size={24} />
            <h2 className="mt-3 font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
