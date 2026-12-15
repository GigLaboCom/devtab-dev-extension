/**
 * «New project» (project-entity §4.4, `#/projects/new`): a project made in this browser — its name (the next free «New
 * project», «New project 2»…), «Create». No companion is needed. Created, the project's page opens in place of this one
 * (the address replaced: «Back» does not come back to an empty form); «Cancel» and Escape go back, or to the list when
 * there is nothing to go back to.
 *
 * The form is a part of its own (`NewProjectForm`), and «Create» hands it one choice: project-from-open-tabs adds to it
 * where to start from. What the registry cannot do is said in a line, never thrown.
 *
 * With what is open (project-from-open-tabs; `fromOpenTabs`, where the edition offers it): «Start from» above the name,
 * the colour, the tabs to keep as links and what becomes of them under it (./ProjectFromOpenTabsChoice.tsx); «Create»
 * makes the project with them (src/projects/projectFromOpenTabs/create.ts) and gives `tabs` back before the project's
 * page opens in place of this one. «Cancel» gives `tabs` back too, and closes a tab the toolbar menu opened when there
 * is nothing to go back to.
 */
import {
  ProjectFromOpenTabsActions,
  ProjectFromOpenTabsColour,
  ProjectFromOpenTabsLinks,
  ProjectFromOpenTabsSources,
  useProjectFromOpenTabs,
} from './ProjectFromOpenTabsChoice';
import { TEXT } from './text';
import { go, replaceRoute, routeHash } from '../route';
import { PROJECT_NAME_MAX, cleanProjectName, nextProjectName } from '@src/projects/projectEntities';
import { createProjectFromOpenTabs } from '@src/projects/projectFromOpenTabs/create';
import { Button } from '@workspace/ui/button';
import { Input } from '@workspace/ui/input';
import { useEffect, useId, useRef, useState } from 'react';
import type { NewProjectFrom } from '../route';
import type { ProjectEntities, ProjectEntityAnswer } from '@src/projects/projectEntities';
import type { ProjectFromOpenTabsCreateDeps } from '@src/projects/projectFromOpenTabs/create';
import type { ProjectFromOpenTabsDefaults } from '@src/projects/projectFromOpenTabs/rules';
import type { ProjectFromOpenTabsPage } from '@src/projects/projectFromOpenTabs/tabs';
import type { FormEvent, ReactElement, ReactNode } from 'react';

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
  /** Drawn above the name (project-from-open-tabs: «Start from»). */
  before?: ReactNode;
  /** Drawn under the name (project-from-open-tabs: the colour, the tabs and what becomes of them). */
  after?: ReactNode;
}

export const NewProjectForm = ({
  defaultName,
  offered,
  problem,
  busy,
  onCreate,
  onCancel,
  before,
  after,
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
      {before}
      <label htmlFor={id}>{T.name}</label>
      <Input
        id={id}
        ref={field}
        value={name}
        maxLength={PROJECT_NAME_MAX}
        data-new-project-name=""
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
      {after}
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

/** What a project made with what is open left to say on its page (project-from-open-tabs §4.8). */
export interface NewProjectNotes {
  /** Ticked tabs not saved as links. */
  readonly notSaved: number;
  /** The group was taken by another project meanwhile: the project was made without it. */
  readonly groupTaken: boolean;
}

/** The page with what is open (project-from-open-tabs): its seams, the address's ids, the edition's word. */
export interface NewProjectFromOpenTabs {
  readonly page: ProjectFromOpenTabsPage;
  /** What «Create» writes to and moves with, besides the registry. */
  readonly create: Omit<ProjectFromOpenTabsCreateDeps, 'entities' | 'self' | 'warn'>;
  readonly from?: NewProjectFrom;
  /** The edition offers more than «Nothing» (`Edition.projectFromOpenTabs`). */
  readonly offered: boolean;
  /** A project's name by its id (whose group it is); null — not known. */
  nameOf(id: string): string | null;
  /** Whether the person chooses a project's mark (the edition's `projectMarkChoice`); absent: yes. */
  readonly markChoice?: boolean;
  /** Task 4's section defaults; absent — this task's. */
  readonly defaults?: ProjectFromOpenTabsDefaults;
}

export interface NewProjectPageProps {
  /** The registry; absent: none here, nothing can be made. */
  entities?: ProjectEntities;
  /** The names of the projects there are, for the next free default. */
  names: readonly string[];
  /** Whether the registry can be read (false: it cannot, and nothing is made). */
  readable: boolean;
  /** The project made: the page's own (the recent list is written when its page opens). */
  onCreated?(answer: ProjectEntityAnswer & { ok: true }, notes?: NewProjectNotes): void;
  /** With what is open; absent — the name alone. */
  fromOpenTabs?: NewProjectFromOpenTabs;
}

/**
 * Back where the person came from; with nothing to go back to — a tab the toolbar menu opened closes (Chrome lets a page
 * close a tab the extension made), any other goes to the list.
 */
const goBack = (opened = false): void => {
  if (window.history.length > 1) window.history.back();
  else {
    if (opened) window.close();
    go(routeHash({ section: 'projects' }));
  }
};

export const NewProjectPage = (props: NewProjectPageProps): ReactElement =>
  props.fromOpenTabs?.offered && props.entities ? (
    <NewProjectFromOpenTabsPage {...props} fromOpenTabs={props.fromOpenTabs} entities={props.entities} />
  ) : (
    <NewProjectAlone {...props} />
  );

/** The page with the name alone (project-entity). */
const NewProjectAlone = ({ entities, names, readable, onCreated }: NewProjectPageProps): ReactElement => {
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
        onCancel={() => goBack()}
      />
    </section>
  );
};

/** The page with what is open (project-from-open-tabs). */
const NewProjectFromOpenTabsPage = ({
  entities,
  names,
  readable,
  onCreated,
  fromOpenTabs,
}: NewProjectPageProps & { entities: ProjectEntities; fromOpenTabs: NewProjectFromOpenTabs }): ReactElement => {
  const T = TEXT.projectEntity;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const state = useProjectFromOpenTabs({
    page: fromOpenTabs.page,
    from: fromOpenTabs.from,
    offered: fromOpenTabs.offered,
    nameOf: fromOpenTabs.nameOf,
    ...(fromOpenTabs.defaults && { defaults: fromOpenTabs.defaults }),
  });
  const offered = readable && state.offer !== null;
  const create = async (choice: NewProjectChoice): Promise<void> => {
    setBusy(true);
    setProblem(null);
    const done = await createProjectFromOpenTabs(
      {
        entities,
        ...fromOpenTabs.create,
        self: state.facts?.self?.id ?? null,
        warn: fromOpenTabs.page.warn,
      },
      state.choiceFor(choice.name),
    );
    if (!done.ok) {
      setBusy(false);
      setProblem(done.why === 'unreadable' ? T.unreadable : T.notSaved);
      return;
    }
    await state.release();
    onCreated?.({ ok: true, entity: done.entity }, { notSaved: done.notSaved, groupTaken: done.groupTaken });
    replaceRoute(routeHash({ section: 'projects', project: done.entity.id }));
  };
  const cancel = (): void => {
    void state.release();
    goBack(fromOpenTabs.from?.tab !== undefined);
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
        defaultName={state.offer?.name ?? nextProjectName(names, T.defaultName)}
        offered={offered}
        problem={problem ?? (readable ? null : T.unreadable)}
        busy={busy}
        onCreate={choice => void create(choice)}
        onCancel={cancel}
        before={<ProjectFromOpenTabsSources state={state} />}
        after={
          <>
            {fromOpenTabs.markChoice !== false && <ProjectFromOpenTabsColour state={state} />}
            <ProjectFromOpenTabsLinks state={state} />
            <ProjectFromOpenTabsActions state={state} />
          </>
        }
      />
    </section>
  );
};
