import { type Formula, type FormulaContext, evaluateBooleanFormula, evaluateFormula } from './formula';

export interface SetVariableAction {
  type: 'set-variable';
  name: string;
  formula: Formula;
}

export interface SwitchAction {
  type: 'switch';
  cases: Array<{
    condition: Formula;
    actions: ActionModel[];
  }>;
  default?: ActionModel[];
}

export interface FetchAction {
  type: 'fetch';
  url: Formula;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, Formula>;
  body?: Formula;
  assignVariable?: string;
  onSuccess?: ActionModel[];
  onError?: ActionModel[];
}

export interface NavigateAction {
  type: 'navigate';
  url: Formula;
  newTab?: boolean;
}

export interface TriggerEventAction {
  type: 'trigger-event';
  eventName: string;
  payload?: Formula;
}

export type ActionModel =
  | SetVariableAction
  | SwitchAction
  | FetchAction
  | NavigateAction
  | TriggerEventAction;

export interface ActionExecutionStep {
  type: ActionModel['type'];
  status: 'ok' | 'error';
  detail?: string;
}

export interface ActionContext {
  formulaContext: FormulaContext;
  setVariable: (name: string, value: unknown) => void;
  navigate?: (url: string, newTab: boolean) => void;
  emitEvent?: (name: string, payload: unknown) => void;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
}

export interface ActionExecutionResult {
  completed: boolean;
  steps: ActionExecutionStep[];
  error?: string;
}

async function runActionList(
  actions: ActionModel[],
  ctx: ActionContext,
  steps: ActionExecutionStep[],
): Promise<void> {
  for (const action of actions) {
    if (ctx.signal?.aborted) {
      throw new Error('Action workflow aborted');
    }

    switch (action.type) {
      case 'set-variable': {
        const value = evaluateFormula(action.formula, ctx.formulaContext);
        ctx.setVariable(action.name, value);
        ctx.formulaContext = {
          ...ctx.formulaContext,
          variables: {
            ...(ctx.formulaContext.variables ?? {}),
            [action.name]: value,
          },
        };
        steps.push({ type: 'set-variable', status: 'ok', detail: action.name });
        break;
      }

      case 'switch': {
        let matched = false;
        for (const branch of action.cases) {
          if (evaluateBooleanFormula(branch.condition, ctx.formulaContext)) {
            matched = true;
            steps.push({ type: 'switch', status: 'ok', detail: 'matched-case' });
            await runActionList(branch.actions, ctx, steps);
            break;
          }
        }
        if (!matched && action.default) {
          steps.push({ type: 'switch', status: 'ok', detail: 'default' });
          await runActionList(action.default, ctx, steps);
        }
        break;
      }

      case 'navigate': {
        const target = String(evaluateFormula(action.url, ctx.formulaContext) ?? '');
        ctx.navigate?.(target, Boolean(action.newTab));
        steps.push({ type: 'navigate', status: 'ok', detail: target });
        break;
      }

      case 'trigger-event': {
        const payload = action.payload
          ? evaluateFormula(action.payload, ctx.formulaContext)
          : undefined;
        ctx.emitEvent?.(action.eventName, payload);
        steps.push({ type: 'trigger-event', status: 'ok', detail: action.eventName });
        break;
      }

      case 'fetch': {
        const url = String(evaluateFormula(action.url, ctx.formulaContext) ?? '');
        const method = action.method ?? 'GET';
        const headers: Record<string, string> = {};
        if (action.headers) {
          for (const [k, f] of Object.entries(action.headers)) {
            headers[k] = String(evaluateFormula(f, ctx.formulaContext) ?? '');
          }
        }
        const bodyVal = action.body ? evaluateFormula(action.body, ctx.formulaContext) : undefined;
        const doFetch = ctx.fetcher ?? globalThis.fetch;

        try {
          const response = await doFetch(url, {
            method,
            headers,
            body:
              bodyVal !== undefined && method !== 'GET'
                ? typeof bodyVal === 'string'
                  ? bodyVal
                  : JSON.stringify(bodyVal)
                : undefined,
            signal: ctx.signal,
          });
          const text = await response.text();
          let parsed: unknown = text;
          try {
            parsed = text ? JSON.parse(text) : null;
          } catch {
            // Keep raw text response when body is non-JSON.
          }

          if (!response.ok) {
            steps.push({ type: 'fetch', status: 'error', detail: `HTTP ${response.status}` });
            if (action.onError) {
              await runActionList(
                action.onError,
                { ...ctx, formulaContext: { ...ctx.formulaContext, event: { status: response.status, data: parsed } } },
                steps,
              );
            }
            break;
          }

          if (action.assignVariable) {
            ctx.setVariable(action.assignVariable, parsed);
            ctx.formulaContext = {
              ...ctx.formulaContext,
              variables: {
                ...(ctx.formulaContext.variables ?? {}),
                [action.assignVariable]: parsed,
              },
            };
          }

          steps.push({ type: 'fetch', status: 'ok', detail: `${method} ${url}` });
          if (action.onSuccess) {
            await runActionList(
              action.onSuccess,
              { ...ctx, formulaContext: { ...ctx.formulaContext, event: parsed } },
              steps,
            );
          }
        } catch (err) {
          const detail = err instanceof Error ? err.message : 'Fetch error';
          steps.push({ type: 'fetch', status: 'error', detail });
          if (action.onError) {
            await runActionList(
              action.onError,
              { ...ctx, formulaContext: { ...ctx.formulaContext, event: { error: detail } } },
              steps,
            );
          }
        }
        break;
      }
    }
  }
}

export async function executeActions(
  actions: ActionModel | ActionModel[],
  ctx: ActionContext,
): Promise<ActionExecutionResult> {
  const list = Array.isArray(actions) ? actions : [actions];
  const steps: ActionExecutionStep[] = [];
  try {
    await runActionList(list, ctx, steps);
    return { completed: true, steps };
  } catch (err) {
    return {
      completed: false,
      steps,
      error: err instanceof Error ? err.message : 'Unknown action error',
    };
  }
}
