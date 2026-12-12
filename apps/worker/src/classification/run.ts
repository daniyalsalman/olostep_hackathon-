import {
  listObservationsToClassify,
  loadClassificationContext,
  saveObservationClassification,
  type Database,
} from "@avp/database";
import { CLASSIFIER_METHOD, CLASSIFIER_VERSION, classifyObservation } from "./classify";

/** Classifies a run's (or given) observations that this classifier version has not processed. */
export async function classifyPendingObservations(
  db: Database,
  businessId: string,
  scope: { runId?: string; observationIds?: string[] },
) {
  const ctx = await loadClassificationContext(db, businessId);
  if (!ctx) return 0;
  const pending = await listObservationsToClassify(db, scope, CLASSIFIER_VERSION);
  for (const o of pending) {
    const { entities, citations } = classifyObservation(o.answerText, o.citations, ctx);
    await saveObservationClassification(db, o, entities, citations, {
      method: CLASSIFIER_METHOD,
      version: CLASSIFIER_VERSION,
    });
  }
  return pending.length;
}
