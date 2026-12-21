import { useState, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, ExternalLink, Lightbulb, Lock, PlayCircle, Store } from "lucide-react";
import DiversifyDemo from "../components/academy/DiversifyDemo.tsx";
import EmergencyFundCalculator from "../components/academy/EmergencyFundCalculator.tsx";
import EvCalculator from "../components/academy/EvCalculator.tsx";
import ModuleIcon from "../components/academy/ModuleIcon.tsx";
import { moduleById, MODULES, type Module, type WidgetId } from "../data/modules.ts";
import { useAcademyProgress } from "../hooks/useAcademyProgress.ts";
import { isModuleComplete, PASS_SCORE, scoreQuiz } from "../lib/academy.ts";
import NotFound from "./NotFound.tsx";

const WIDGETS: Record<WidgetId, ComponentType> = {
  "ev-calculator": EvCalculator,
  "emergency-fund": EmergencyFundCalculator,
  "diversify-demo": DiversifyDemo,
};

export default function ModulePlayer() {
  const { moduleId = "" } = useParams();
  const module = moduleById(moduleId);
  if (!module) return <NotFound />;
  return <Player key={module.id} module={module} />;
}

function Player({ module }: { module: Module }) {
  const { progress, completeLesson, submitQuiz } = useAcademyProgress();
  const done = progress.modules[module.id]?.lessonsDone ?? [];
  const firstOpen = module.lessons.findIndex((lesson) => !done.includes(lesson.id));
  const [step, setStep] = useState(firstOpen === -1 ? module.lessons.length : firstOpen);

  const quizStep = module.lessons.length;
  const lesson = module.lessons[step];
  const lessonIds = module.lessons.map((item) => item.id);
  const complete = isModuleComplete(progress, module.id, lessonIds);
  const nextModule = MODULES.find((item) => item.number === module.number + 1) ?? null;

  function go(target: number) {
    if (lesson && target > step) completeLesson(module.id, lesson.id);
    setStep(Math.max(0, Math.min(quizStep, target)));
    window.scrollTo({ top: 0 });
  }

  const Widget = lesson?.widget ? WIDGETS[lesson.widget] : null;

  return (
    <div className="relative mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link to="/learn" className="btn-ghost relative -ml-3">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All Modules
      </Link>

      <header className="relative mt-4 flex items-start gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-line bg-brand-soft text-brand-ink">
          <ModuleIcon name={module.icon} className="size-7" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-ink-muted sm:text-sm">
            Module {module.number} · {module.level} · {module.minutes} Minutes
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{module.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">{module.subtitle}</p>
        </div>
      </header>

      <nav aria-label="Module Steps" className="relative mt-8">
        <ol className="flex gap-2 overflow-x-auto pb-2">
          {module.lessons.map((item, index) => {
            const isDone = done.includes(item.id);
            const isCurrent = index === step;
            return (
              <li key={item.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => go(index)}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                    isCurrent
                      ? "border-primary bg-primary text-on-primary"
                      : "border-line bg-surface text-ink-muted hover:text-ink"
                  }`}
                >
                  <span
                    className={`flex size-5 items-center justify-center rounded-full text-xs ${
                      isCurrent ? "bg-on-primary/20" : isDone ? "bg-brand-soft text-brand-ink" : "bg-surface-2"
                    }`}
                  >
                    {isDone && !isCurrent ? <Check className="size-3" aria-hidden="true" /> : index + 1}
                  </span>
                  <span className="hidden sm:inline">{item.title}</span>
                  <span className="sm:hidden">Lesson {index + 1}</span>
                  {isDone && <span className="sr-only">(Completed)</span>}
                </button>
              </li>
            );
          })}
          <li className="shrink-0">
            <button
              type="button"
              onClick={() => go(quizStep)}
              aria-current={step === quizStep ? "step" : undefined}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                step === quizStep ? "border-primary bg-primary text-on-primary" : "border-line bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              {complete ? <Check className="size-4" aria-hidden="true" /> : <PlayCircle className="size-4" aria-hidden="true" />}
              Quiz
            </button>
          </li>
        </ol>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(step / quizStep) * 100}%` }} />
        </div>
      </nav>

      {lesson ? (
        <article className="card relative mt-6 p-6 sm:p-8" aria-labelledby="lesson-heading">
          <p className="eyebrow">
            Lesson {step + 1} of {module.lessons.length}
          </p>
          <h2 id="lesson-heading" className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
            {lesson.title}
          </h2>
          <div className="mt-5 max-w-prose space-y-4 text-base leading-relaxed text-ink">
            {lesson.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <aside className="mt-6 flex gap-3 rounded-2xl border border-line bg-surface-2 p-4 sm:p-5">
            <Lightbulb className="mt-0.5 size-5 shrink-0 text-brand-ink" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-base font-semibold tracking-tight">Key Idea</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted sm:text-base">{lesson.keyIdea}</p>
            </div>
          </aside>
          {Widget && (
            <div className="mt-6">
              <Widget />
            </div>
          )}
          <div className="mt-8 flex flex-wrap justify-between gap-3">
            <button type="button" className="btn-secondary" onClick={() => go(step - 1)} disabled={step === 0}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              Previous
            </button>
            <button type="button" className="btn-primary" onClick={() => go(step + 1)}>
              {step === quizStep - 1 ? "Take the Quiz" : "Next Lesson"}
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </article>
      ) : (
        <Quiz module={module} complete={complete} onSubmit={(score) => submitQuiz(module.id, score)} onBack={() => go(quizStep - 1)} />
      )}

      <section aria-labelledby="practice-heading" className="card relative mt-6 p-6 sm:p-7">
        <h2 id="practice-heading" className="flex items-center gap-2 text-lg font-semibold tracking-tight sm:text-xl">
          {complete ? <Check className="size-5 text-brand-ink" aria-hidden="true" /> : <Lock className="size-5 text-ink-muted" aria-hidden="true" />}
          Practice What You Learned
        </h2>
        {complete ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
              You completed this module. Put it to work with a practice run.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to="/simulate" className="btn-primary">
                Open the Sandbox
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link to="/market" className="btn-secondary">
                <Store className="size-4" aria-hidden="true" />
                Visit the Market
              </Link>
              {nextModule && (
                <Link to={`/learn/${nextModule.id}`} className="btn-secondary">
                  Next: Module {nextModule.number}
                </Link>
              )}
            </div>
          </>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
            Finish every lesson and score at least {PASS_SCORE} of {module.quiz.length} on the quiz to unlock practice in
            the Sandbox.
          </p>
        )}
      </section>

      <section aria-labelledby="resources-heading" className="relative mt-6">
        <h2 id="resources-heading" className="text-lg font-semibold tracking-tight">
          Official Sources
        </h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {module.resources.map((resource) => (
            <li key={resource.url + resource.label}>
              <a
                href={resource.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 text-sm leading-relaxed transition-colors hover:bg-surface-2"
              >
                <span className="min-w-0">
                  <span className="mr-2 text-xs font-semibold text-brand-ink">{resource.org}</span>
                  {resource.label}
                </span>
                <ExternalLink className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Quiz({
  module,
  complete,
  onSubmit,
  onBack,
}: {
  module: Module;
  complete: boolean;
  onSubmit: (score: number) => void;
  onBack: () => void;
}) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => module.quiz.map(() => null));
  const [submitted, setSubmitted] = useState(false);
  const score = scoreQuiz(module.quiz, answers);
  const allAnswered = answers.every((answer) => answer !== null);

  function submit() {
    setSubmitted(true);
    onSubmit(score);
  }

  function retry() {
    setAnswers(module.quiz.map(() => null));
    setSubmitted(false);
  }

  return (
    <article className="card relative mt-6 p-6 sm:p-8" aria-labelledby="quiz-heading">
      <p className="eyebrow">Module Quiz</p>
      <h2 id="quiz-heading" className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
        Check Your Understanding
      </h2>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted sm:text-base">
        Answer all {module.quiz.length} questions. You need {PASS_SCORE} correct answers to complete the module.
      </p>
      <ol className="mt-6 space-y-6">
        {module.quiz.map((question, index) => (
          <li key={question.id}>
            <fieldset>
              <legend className="text-base font-semibold tracking-tight sm:text-lg">
                {index + 1}. {question.prompt}
              </legend>
              <div className="mt-3 grid gap-2">
                {question.choices.map((choice, choiceIndex) => {
                  const chosen = answers[index] === choiceIndex;
                  const correct = question.answer === choiceIndex;
                  const tone = !submitted
                    ? chosen
                      ? "border-primary bg-brand-soft"
                      : "border-line bg-surface hover:bg-surface-2"
                    : correct
                      ? "border-positive bg-brand-soft"
                      : chosen
                        ? "border-negative bg-surface"
                        : "border-line bg-surface opacity-70";
                  return (
                    <label
                      key={choice}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-sm leading-relaxed transition-colors sm:text-base ${tone}`}
                    >
                      <input
                        type="radio"
                        name={question.id}
                        checked={chosen}
                        disabled={submitted}
                        onChange={() => setAnswers((current) => current.map((value, i) => (i === index ? choiceIndex : value)))}
                        className="mt-1 accent-brand-600"
                      />
                      <span className="min-w-0 flex-1">{choice}</span>
                      {submitted && correct && (
                        <span className="shrink-0 text-xs font-semibold text-positive">Correct</span>
                      )}
                    </label>
                  );
                })}
              </div>
              {submitted && <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">{question.explanation}</p>}
            </fieldset>
          </li>
        ))}
      </ol>

      {submitted ? (
        <div
          role="status"
          className={`mt-8 rounded-2xl border p-4 sm:p-5 ${
            score >= PASS_SCORE ? "border-positive bg-brand-soft" : "border-line bg-surface-2"
          }`}
        >
          <p className="text-lg font-semibold tracking-tight">
            You scored {score} of {module.quiz.length}.
          </p>
          <p className="mt-2 text-sm leading-relaxed sm:text-base">
            {score >= PASS_SCORE
              ? complete
                ? "Well done. You completed this module."
                : "Well done. Finish every lesson to complete the module."
              : "Review the lessons and try again. You can retake the quiz as many times as you like."}
          </p>
          <button type="button" onClick={retry} className="btn-secondary mt-4 text-sm">
            Retake Quiz
          </button>
        </div>
      ) : (
        <div className="mt-8 flex flex-wrap justify-between gap-3">
          <button type="button" className="btn-secondary" onClick={onBack}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Previous
          </button>
          <button type="button" className="btn-primary" onClick={submit} disabled={!allAnswered}>
            Submit Answers
          </button>
        </div>
      )}
    </article>
  );
}
