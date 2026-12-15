/**
 * «New project» (project-entity §4.4, `#/projects/new`): a project made in this browser — its name (the next free «New
 * project», «New project 2»…), «Create». No companion is needed. Created, the project's page opens in place of this one
 * (the address replaced: «Back» does not come back to an empty form); «Cancel» and Escape go back, or to the list when
 * there is nothing to go back to.
 *
 * The form is a part of its own (`NewProjectForm`), and «Create» hands it one choice: project-from-open-tabs adds to it
 * where to start from. What the registry cannot do is said in a line, never thrown.
 */
import { TEXT } from './text';
import { go, replaceRoute, routeHash } from '../route';
import { PROJECT_NAME_MAX, cleanProjectName, nextProjectName } from '@src/projects/projectEntities';
import { Button } from '@workspace/ui/button';
import { Input } from '@workspace/ui/input';
import { useEffect, useId, useRef, useState } from 'react';
import type { ProjectEntities, ProjectEntityAnswer } from '@src/projects/projectEntities';
import type { FormEvent, ReactElement } from 'react';

/** What the form hands «Create»: here the name; project-from-open-tabs adds where to start from. */
export interface NewProjectChoice {
  name: string;
}

export interface NewProjectFormProps {
  /** The name the field starts with. */
  defaultName: string;
  /** Whether a project can be made now (the registry read). */
  offered: boolean;
  /** What stops it, said under the field; null — nothing. */
  problem: string | null;
  busy: boolean;
  onCreate(choice: NewProjectChoice): void;
  onCancel(): void;
}

export const NewProjectForm = ({
  defaultName,
  offered,
  problem,
  busy,
  onCreate,
  onCancel,
}: NewProjectFormProps): ReactElement => {
  const T = TEXT.projectEntity;
  const [name, setName] = useState(defaultName);
  const field = useRef<HTMLInputElement | null>(null);
  const id = useId();
  // The default comes once the registry is read: taken while the person has not typed.
  const typed = useRef(false);
  useEffect(() => {
    if (!typed.current) setName(defaultName);
  }, [defaultName]);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const clean = cleanProjectName(name, PROJECT_NAME_MAX);
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (!clean || !offered || busy) return;
    onCreate({ name: clean });
  };
  return (
    <form className="kit-projects-entity-form" data-new-project-form="" onSubmit={submit}>
      <label htmlFor={id}>{T.name}</label>
      <Input
        id={id}
        ref={field}
        value={name}
        maxLength={PROJECT_NAME_MAX}
        autoComplete="off"
        spellCheck={false}
        onChange={event => {
          typed.current = true;
          setName(event.target.value);
        }}
        onKeyDown={event => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          onCancel();
        }}
      />
      <p className="kit-projects-part-hint">{T.formHint}</p>
      {problem && (
        <p className="kit-projects-note" data-tone="error" role="status" data-new-project-problem="">
          {problem}
        </p>
      )}
      <div className="kit-projects-entity-actions">
        <Button type="button" variant="outline" onClick={onCancel}>
          {T.cancel}
        </Button>
        <Button type="submit" disabled={!clean || !offered || busy} data-new-project-create="">
          {T.create}
        </Button>
      </div>
    </form>
  );
};

export interface NewProjectPageProps {
  /** The registry; absent: none here, nothing can be made. */
  entities?: ProjectEntities;
  /** The names of the projects there are, for the next free default. */
  names: readonly string[];
  /** Whether the registry can be read (false: it cannot, and nothing is made). */
  readable: boolean;
  /** The project made: the page's own (the recent list is written when its page opens). */
  onCreated?(answer: ProjectEntityAnswer & { ok: true }): void;
}

/** Back where the person came from; to the list when this page is where the tab started. */
const goBack = (): void => {
  if (window.history.length > 1) window.history.back();
  else go(routeHash({ section: 'projects' }));
};

export const NewProjectPage = ({ entities, names, readable, onCreated }: NewProjectPageProps): ReactElement => {
  const T = TEXT.projectEntity;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const offered = !!entities && readable;
  const create = async (choice: NewProjectChoice): Promise<void> => {
    if (!entities) return;
    setBusy(true);
    setProblem(null);
    const answer = await entities.create(choice.name);
    setBusy(false);
    // The registry logs its own fixed phrase; the page says it in a line.
    if (!answer.ok) {
      setProblem(answer.why === 'unreadable' ? T.unreadable : T.notSaved);
      return;
    }
    onCreated?.(answer);
    replaceRoute(routeHash({ section: 'projects', project: answer.entity.id }));
  };
  return (
    <section className="kit-projects-entity-page" aria-labelledby="new-project-title" data-new-project="">
      <header className="kit-section-head">
        <div>
          <h1 id="new-project-title" className="kit-section-title">
            {T.newProject}
          </h1>
        </div>
      </header>
      <NewProjectForm
        defaultName={nextProjectName(names, T.defaultName)}
        offered={offered}
        problem={problem ?? (offered ? null : T.unreadable)}
        busy={busy}
        onCreate={choice => void create(choice)}
        onCancel={goBack}
      />
    </section>
  );
};
