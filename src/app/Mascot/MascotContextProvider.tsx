// ─────────────────────────────────────────────────────────────────
//  Mascot · Context Provider — page-independent wiring
//
//  The mascot never reaches into a page; a page feeds it inputs. This
//  provider formalises that contract: wrap any subtree with the inputs,
//  drop <MascotHost/> wherever you like, and the mascot appears fully
//  decoupled from how the page is built. (Passing props to <Mascot/>
//  directly works too — this is the ergonomic alternative.)
// ─────────────────────────────────────────────────────────────────
import { createContext, useContext, ReactNode } from 'react';
import { Mascot } from './Mascot';
import { AppContext, AssistantAction, SelectionData } from './MascotAI';
import { NetworkHealth } from './MascotHealth';

/** The complete input contract a host page supplies to the mascot. */
export interface MascotInputs {
  ctx: AppContext;
  health: NetworkHealth;
  selection: SelectionData;
  hidden?: boolean;
  onAction: (a: AssistantAction) => void;
}

const MascotCtx = createContext<MascotInputs | null>(null);

export function useMascotInputs(): MascotInputs {
  const v = useContext(MascotCtx);
  if (!v) throw new Error('useMascotInputs must be used within <MascotProvider>');
  return v;
}

export function MascotProvider({ value, children }: { value: MascotInputs; children?: ReactNode }) {
  return <MascotCtx.Provider value={value}>{children}</MascotCtx.Provider>;
}

/** Renders the mascot from context — place anywhere inside a MascotProvider. */
export function MascotHost() {
  const inputs = useMascotInputs();
  return <Mascot {...inputs} />;
}
