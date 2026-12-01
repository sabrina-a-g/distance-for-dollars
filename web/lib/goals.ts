import { db } from "@/src/prisma/db";
import { Temporal } from "@js-temporal/polyfill";
import { PledgeRule } from "./pledgeRules";

export type GoalStatus = "active" | "completed" | "paused" | "cancelled";


export async function createGoal(athleteId: bigint, goalType: string, startDate: Temporal.Instant, rules: PledgeRule[]) {
// 1. check whether this athlete already has an active goal (you can reuse getActiveGoal)
    const activeGoal = await getActiveGoal(athleteId);

// 2. if they do, throw an error saying so, and stop
    if (activeGoal) {
        throw new Error("Athlete already has an active goal");
    }

// 3. create the Goal row: athleteId, goalType, startDate, plus createdDate (now) and status "active"
    const newGoal = await db.orm.public.Goal.create({
        athleteId,
        goalType,
        startDate: startDate as any,
        createdDate: Temporal.Now.instant(),
        status: "active"
    });
// 4. keep what that returns, because you need its goalId
    const goalId = newGoal.goalId;
// 5. create one GoalRule row per rule in the list, each with that goalId
    for (const rule of rules) {
        await db.orm.public.GoalRule.create({
            goalId,
            category: rule.category,
            unit: rule.unit,
            rate: String(rule.rate)
        });
    }
// 6. return the new goal (or call getActiveGoal again to return it with its rules)
    return getActiveGoal(athleteId);
}

export async function getActiveGoal(athleteId: bigint) {
    const activeGoal = await db.orm.public.Goal.where({ athleteId, status: "active" }).first();
    if (!activeGoal) return null;

    const ruleLookup = await db.orm.public.GoalRule.where({ goalId: activeGoal.goalId }).all();
    const rules: PledgeRule[] = ruleLookup.map(rule => ({
        category: rule.category as PledgeRule["category"],
        unit: rule.unit as PledgeRule["unit"],
        rate: Number(rule.rate)
    }));
    return { ...activeGoal, rules };
}

