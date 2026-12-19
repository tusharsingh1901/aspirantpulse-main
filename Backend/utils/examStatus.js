const startOfToday = (now = new Date()) => {
    const day = new Date(now);
    day.setHours(0, 0, 0, 0);
    return day;
};

const asDate = (value) => {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

const LATER_STAGES = ["admit_card", "exam_conducted", "result_out"];

export const resolveLiveStatus = (exam, now = new Date()) => {
    const dates = exam?.dates || {};
    const applyStart = asDate(dates.applyStart);
    const applyEnd = asDate(dates.applyEnd);
    const examDate = asDate(dates.examDate);
    const resultDate = asDate(dates.resultDate);
    const stored = exam?.status || "upcoming";
    const today = startOfToday(now);

    if (stored === "result_out" || (resultDate && resultDate < today)) return "result_out";
    if (stored === "admit_card" || stored === "exam_conducted") {
        if (examDate && examDate < today) return "exam_conducted";
        return stored;
    }
    if (applyEnd && applyEnd < today) return "apply_closed";
    if (applyStart && applyStart <= now && (!applyEnd || applyEnd >= today)) return "apply_open";
    if (applyStart && applyStart > now) return "notification_out";
    if (LATER_STAGES.includes(stored)) return stored;
    return stored;
};

export const withLiveStatus = (exam, now = new Date()) => {
    if (!exam) return exam;
    return { ...exam, status: resolveLiveStatus(exam, now) };
};

export const statusFilter = (status, now = new Date()) => {
    const today = startOfToday(now);
    if (status === "apply_open") {
        return {
            status: { $nin: LATER_STAGES },
            "dates.applyStart": { $lte: now },
            $or: [{ "dates.applyEnd": null }, { "dates.applyEnd": { $gte: today } }],
        };
    }
    if (status === "apply_closed") {
        return {
            status: { $nin: LATER_STAGES },
            "dates.applyEnd": { $lt: today },
        };
    }
    if (status === "notification_out") {
        return {
            status: { $nin: [...LATER_STAGES, "apply_closed"] },
            "dates.applyStart": { $gt: now },
        };
    }
    if (status === "exam_conducted") {
        return {
            $or: [
                { status: "exam_conducted" },
                { status: "admit_card", "dates.examDate": { $lt: today } },
            ],
        };
    }
    if (status === "admit_card") {
        return {
            status: "admit_card",
            $or: [{ "dates.examDate": null }, { "dates.examDate": { $gte: today } }],
        };
    }
    if (status === "result_out") {
        return {
            $or: [{ status: "result_out" }, { "dates.resultDate": { $lt: today } }],
        };
    }
    return { status };
};
