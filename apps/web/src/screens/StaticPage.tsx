import type { ReactNode } from 'react';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { PAGES, SUPPORT_EMAIL } from '../lib/copy';

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto min-h-screen w-full max-w-[420px] px-4">
      <Header />
      <main className="pt-6">
        <h1 className="font-galmuri11 text-xl font-bold">{title}</h1>
        <div className="mt-6 flex flex-col gap-4 break-keep text-base">{children}</div>
      </main>
      <Footer />
    </div>
  );
}

const h2 = 'font-galmuri11 text-lg font-bold';
const mail = (
  <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>
    {SUPPORT_EMAIL}
  </a>
);

export function About() {
  const p = PAGES.about;
  return (
    <Page title={p.title}>
      <p>{p.body}</p>
      <h2 className={`${h2} mt-4`}>{p.listenTitle}</h2>
      <dl className="flex flex-col gap-3">
        {p.listen.map((l) => (
          <div key={l.name}>
            <dt className="font-bold">{l.name}</dt>
            <dd>{l.text}</dd>
          </div>
        ))}
      </dl>
      <h2 className={`${h2} mt-4`}>{p.tipsTitle}</h2>
      <ul className="flex list-disc flex-col gap-2 pl-4">
        {p.tips.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <h2 className={`${h2} mt-4`}>{p.guideTitle}</h2>
      <ul className="flex list-disc flex-col gap-2 pl-4">
        {p.guide.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <p className="border-t border-dashed border-ink pt-4 text-center text-sm text-ink-soft">{p.notice}</p>
    </Page>
  );
}

export function Privacy() {
  const p = PAGES.privacy;
  return (
    <Page title={p.title}>
      {p.sections.map((s) => (
        <section key={s.title}>
          <h2 className={h2}>{s.title}</h2>
          <p className="mt-2">{s.text === SUPPORT_EMAIL ? mail : s.text}</p>
        </section>
      ))}
    </Page>
  );
}

export function Contact() {
  const p = PAGES.contact;
  const [before, after] = p.body('\u0000').split('\u0000');
  return (
    <Page title={p.title}>
      <p>
        {before}
        {mail}
        {after}
      </p>
      <p className="text-sm text-ink-soft">{p.reply}</p>
    </Page>
  );
}
