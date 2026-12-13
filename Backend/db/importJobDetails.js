import { readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./index.js";
import Exam from "../models/exam.model.js";
import ExamUpdate from "../models/examUpdate.model.js";

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
const JOBS_FILE = resolve(__dirname, "../../Script/jobs_master.json");
const ADMIT_FILE = resolve(__dirname, "../../Script/admit_master.json");

const parseDateField = (entry) => {
  if (!entry) return null;
  if (typeof entry === "string") {
    const d = new Date(entry);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (entry.iso) {
    const d = new Date(entry.iso);
    if (!Number.isNaN(d.getTime())) return d;
  }
  if (entry.text) {
    const d = new Date(entry.text);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
};

const normalizeExamKey = (text = "") =>
  text
    .toLowerCase()
    .replace(/\b(admit\s*card|hall\s*ticket|exam\s*date|recruitment|online\s*form|vacancy|vacancies|notification|result|merit\s*list|answer\s*key|score\s*card|dummy|out|download|check|released|short\s*details|various\s*post|posts?)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const STATE_PATTERNS = [
  ["Uttar Pradesh", /\buttar pradesh|\bupsssc\b|\buppsc\b|\bup police\b|\bupessc\b|\ballahabad high court\b|\bup\s+(tet|deled|bed|anganwadi|nhm)\b/],
  ["Madhya Pradesh", /\bmadhya pradesh|\bmpesb\b|\bmppsc\b|\bmp police\b|\bmp high court\b|\bmp\s+(tet|patwari)\b/],
  ["Bihar", /\bbihar|\bbpsc\b|\bbpssc\b|\bbceceb\b|\bpatna high court\b|\bbseb\b|\bsav bihar\b|\bcsbc\b|\bbtss?c\b/],
  ["Rajasthan", /\brajasthan|\brssb\b|\brsmssb\b|\brpsc\b|\breet\b/],
  ["Uttarakhand", /\buttarakhand|\bukpsc\b|\buksssc\b|\butet\b/],
  ["Chhattisgarh", /\bchhattisgarh|\bcgpsc\b|\bcg vyapam\b|\bcg\s+police\b/],
  ["Himachal Pradesh", /\bhimachal|\bhppsc\b|\bhpas\b|\bhpssc\b|\bhprca\b/],
  ["Jharkhand", /\bjharkhand|\bjpsc\b|\bjssc\b/],
  ["Maharashtra", /\bmaharashtra|\bmpsc\b|\bbombay high court\b/],
  ["Gujarat", /\bgujarat|\bgpsc\b|\bgsssb\b/],
  ["Haryana", /\bharyana|\bhpsc\b|\bhssc\b|\bhtet\b/],
  ["Punjab", /\bpunjab|\bppsc\b|\bpsssb\b/],
  ["Karnataka", /\bkarnataka|\bkpsc\b|\bkea\b/],
  ["Tamil Nadu", /\btamil nadu|\btnpsc\b|\btrb\b/],
  ["Kerala", /\bkerala|\bkerala psc\b/],
  ["West Bengal", /\bwest bengal|\bwbpsc\b|\bwbcs\b|\bwbp\b/],
  ["Odisha", /\bodisha|\bopsc\b|\bossc\b|\bosssc\b/],
  ["Assam", /\bassam|\bapsc\b/],
  ["Andhra Pradesh", /\bandhra pradesh|\bappsc\b/],
  ["Telangana", /\btelangana|\btspsc\b|\btgpsc\b/],
  ["Jammu & Kashmir", /\bjammu|\bjkpsc\b|\bjkssb\b/],
  ["Delhi", /\bdelhi\b|\bdsssb\b/],
];

const inferState = (text) => {
  const value = text.toLowerCase();
  for (const [state, pattern] of STATE_PATTERNS) {
    if (pattern.test(value)) return state;
  }
  return null;
};

const inferBoard = (text, state) => {
  const value = text.toLowerCase();
  if (/\bupsc\b/.test(value)) return "UPSC";
  if (/\bssc\b|staff selection/.test(value)) return "SSC";
  if (/\bibps\b/.test(value)) return "IBPS";
  if (/\bsbi\b|state bank of india/.test(value)) return "SBI";
  if (/\brrb\b|railway|rrc\b/.test(value)) return "RRB";
  if (
    state ||
    /\b(psc|sssc|sssb|high court|vyapam|esb|dsssb|csbc|btsc|bseb|sav bihar)\b/.test(value)
  ) {
    return "StatePSC";
  }
  return "Other";
};

const inferLevel = (board, state) => (board === "StatePSC" || state ? "State" : "Central");

const inferCategory = (text) => {
  const value = text.toLowerCase();
  const cats = [];
  if (/police|constable|\bsi\b|cpo|subedar|daroga|home guard|jail|warder|fireman|excise/.test(value)) cats.push("Police");
  if (/teacher|tet\b|utet\b|htet\b|reet\b|stet\b|ctet\b|anganwadi|professor|lecturer|kvs|nvs|pgt|tgt|prt|deled|b\.ed|sav\b|school/.test(value)) cats.push("Teaching");
  if (/bank|ibps|sbi|rbi|nabard|lbo|finance|\bpo\b|clerk\b|apprentice/.test(value)) cats.push("Banking");
  if (/railway|rrb|rrc|ntpc|alp\b|group d|rpf\b/.test(value)) cats.push("Railways");
  if (/engineer|\bje\b|\bae\b|scientist|technician|gate\b|isro|drdo|barc|bhel|ntpc|ongc|town planner|iti\b/.test(value)) cats.push("Engineering");
  if (/insurance|lic\b|uiicl|niacl|gic\b|esic\b|epfo\b/.test(value)) cats.push("Insurance");
  if (/defence|nda\b|cds\b|afcat|capf|army|navy|air force|agniveer|coast guard|bsf|crpf|cisf|itbp|ssb\b/.test(value)) cats.push("Defence");
  if (/upsc|pcs\b|psc\b|civil service|ias\b|ips\b|cgl\b|chsl\b|mts\b|high court|assistant|stenographer|typist|prosecution|adpo|gds\b|post\b|nbems|aiims|norcet/.test(value)) {
    cats.push("Civil Services");
  }
  return cats;
};

const inferEducation = (item) => {
  const text = [
    item.summary || "",
    ...(item.vacancies || []).map((v) => `${v.post_name || ""} ${v.eligibility || ""}`),
  ].join(" ").toLowerCase();
  if (/post graduate|\bpg\b|master|m\.sc|m\.a|m\.tech|mba/.test(text)) return "Post Graduate";
  if (/graduate|bachelor|degree|b\.tech|b\.e|b\.sc|b\.a|b\.com|llb|mbbs/.test(text)) return "Graduate";
  if (/12th|10\+2|intermediate|higher secondary/.test(text)) return "12th Pass";
  if (/class 10|10th|matric|high school/.test(text)) return "10th Pass";
  return "Any";
};

const inferStatus = (item, dates, isAdmitSource = false) => {
  const text = `${item.title || ""} ${item.listing_status || ""} ${item.admit_card_status || ""}`.toLowerCase();
  if (/result/.test(text)) return "result_out";
  if (isAdmitSource || /admit card|hall ticket/.test(text) || item.admit_links?.length) return "admit_card";
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (dates.applyEnd && dates.applyEnd < now) return "apply_closed";
  if (dates.applyStart && dates.applyStart <= now && (!dates.applyEnd || dates.applyEnd >= now)) return "apply_open";
  if (dates.applyStart && dates.applyStart > now) return "notification_out";
  return "upcoming";
};

const pickLink = (links, types, labelNeedles) => {
  const list = Array.isArray(links) ? links : [];
  const byType = list.find((l) => types.includes((l.type || "").toLowerCase()) && l.url);
  if (byType) return byType.url;
  const byLabel = list.find((l) =>
    l.url && labelNeedles.some((n) => `${l.label || ""} ${l.url}`.toLowerCase().includes(n))
  );
  return byLabel?.url || "";
};

const buildEligibilityMd = (item, educationRequired) => {
  const parts = [];
  if (educationRequired && educationRequired !== "Any") {
    parts.push(`**Minimum qualification:** ${educationRequired}`);
  }
  if (item.age && (item.age.min_years || item.age.max_years)) {
    const range = [
      item.age.min_years && `Min ${item.age.min_years} yrs`,
      item.age.max_years && `Max ${item.age.max_years} yrs`,
    ].filter(Boolean).join(" · ");
    parts.push(`**Age limit:** ${range}`);
  }
  if (item.total_posts) {
    parts.push(`**Total vacancies:** ${item.total_posts}`);
  }
  const eligLines = (item.vacancies || [])
    .filter((v) => v.eligibility)
    .map((v) => `- **${v.post_name || "Post"}**: ${v.eligibility}`);
  if (eligLines.length) parts.push(eligLines.join("\n"));
  if (parts.length === 0) {
    parts.push("Check the official notification link for complete educational qualification, age limit, and category relaxation rules.");
  }
  return parts.join("\n\n");
};

const mapRecord = (item, { isAdmitSource = false } = {}) => {
  const title = typeof item.title === "string" ? item.title.trim() : "";
  if (!title) return null;

  const blob = `${title} ${item.exam_name || ""} ${item.subtitle || ""} ${item.organization || ""} ${item.summary || ""}`;
  const state = inferState(blob);
  const board = inferBoard(blob, state);
  const d = item.dates || {};

  const dates = {
    notificationDate: parseDateField(item.published_at) || parseDateField(d.apply_start),
    applyStart: parseDateField(d.apply_start) || parseDateField(d.registration_start),
    applyEnd: parseDateField(d.apply_end) || parseDateField(d.registration_end),
    examDate: parseDateField(d.exam) || parseDateField(d.pre_exam) || parseDateField(d.mains_exam),
    admitCardDate: parseDateField(d.admit_card),
    resultDate: parseDateField(d.result),
  };

  const allLinks = [...(item.admit_links || []), ...(item.links || [])];
  const notificationUrl = pickLink(allLinks, ["notification", "official_website"], ["notification", "official"]) || item.url || "";
  const applyUrl = pickLink(allLinks, ["apply", "registration"], ["apply", "registration"]) || notificationUrl;
  const admitUrl = pickLink(allLinks, ["admit_card"], ["admit", "hall ticket"]) || (isAdmitSource ? item.url || "" : "");
  const resultUrl = pickLink(allLinks, ["result"], ["result", "merit"]);

  const sourceKey = `src:${item.id || item.url}`;
  const canonicalKey = `key:${normalizeExamKey(item.exam_name || title)}`;

  const educationRequired = inferEducation(item);

  return {
    canonicalKey,
    sourceKey,
    exam: {
      examName: title,
      shortTitle: (item.exam_name || title).replace(/\s+/g, " ").trim().slice(0, 72),
      board,
      categories: inferCategory(blob),
      level: inferLevel(board, state),
      state,
      tags: [
        sourceKey,
        canonicalKey,
        item.organization || null,
        item.advertisement_no ? `Advt: ${item.advertisement_no}` : null,
        item.total_posts ? `${item.total_posts} posts` : null,
      ].filter(Boolean),
      status: inferStatus(item, dates, isAdmitSource),
      educationRequired,
      dates,
      officialLinks: {
        notification: notificationUrl,
        apply: applyUrl,
        admitCard: admitUrl,
        result: resultUrl,
      },
      detailedDescription_md: item.summary || item.subtitle || "",
      eligibilityDescription_md: buildEligibilityMd(item, educationRequired),
    },
  };
};

const importJobs = async () => {
  const clearFirst = process.argv.includes("--replace");
  await connectDB();

  if (clearFirst) {
    await Exam.deleteMany({});
    await ExamUpdate.deleteMany({});
    console.log("Cleared existing exams and examupdates.");
  }

  let jobsUpserted = 0;
  let admitsLinked = 0;
  let admitsCreated = 0;

  // 1. Import parent job notifications first
  const jobsPayload = JSON.parse(readFileSync(JOBS_FILE, "utf8"));
  const jobRecords = Array.isArray(jobsPayload) ? jobsPayload : (jobsPayload.jobs || []);

  for (const item of jobRecords) {
    const mapped = mapRecord(item, { isAdmitSource: false });
    if (!mapped) continue;
    await Exam.updateOne(
      { tags: { $in: [mapped.sourceKey, mapped.canonicalKey] } },
      { $set: mapped.exam },
      { upsert: true }
    );
    jobsUpserted += 1;
  }

  // 2. Import admit-card notices: link to parent Exam when found, else create + attach ExamUpdate
  const admitPayload = JSON.parse(readFileSync(ADMIT_FILE, "utf8"));
  const admitRecords = Array.isArray(admitPayload) ? admitPayload : (admitPayload.items || []);

  for (const item of admitRecords) {
    const mapped = mapRecord(item, { isAdmitSource: true });
    if (!mapped) continue;

    let parent = await Exam.findOne({ tags: { $in: [mapped.sourceKey, mapped.canonicalKey] } });

    if (parent) {
      const updateSet = {
        status: "admit_card",
        "officialLinks.admitCard": mapped.exam.officialLinks.admitCard || parent.officialLinks?.admitCard || "",
      };
      if (mapped.exam.dates.examDate && !parent.dates?.examDate) {
        updateSet["dates.examDate"] = mapped.exam.dates.examDate;
      }
      if (mapped.exam.dates.admitCardDate) {
        updateSet["dates.admitCardDate"] = mapped.exam.dates.admitCardDate;
      }
      await Exam.updateOne(
        { _id: parent._id },
        { $set: updateSet, $addToSet: { tags: mapped.sourceKey } }
      );
      admitsLinked += 1;
    } else {
      parent = await Exam.create(mapped.exam);
      admitsCreated += 1;
    }

    // Record the admit card release as an ExamUpdate linked to the parent Exam
    await ExamUpdate.updateOne(
      { examId: parent._id, type: "admit_card", title: mapped.exam.examName },
      {
        $set: {
          examId: parent._id,
          type: "admit_card",
          title: mapped.exam.examName,
          body: mapped.exam.detailedDescription_md,
          officialUrl: mapped.exam.officialLinks.admitCard || mapped.exam.officialLinks.notification,
          publishedAt: mapped.exam.dates.notificationDate || new Date(),
        },
      },
      { upsert: true }
    );
  }

  const totalExams = await Exam.countDocuments();
  const totalUpdates = await ExamUpdate.countDocuments();
  console.log(
    `Done. Jobs upserted: ${jobsUpserted} | Admits linked to parent: ${admitsLinked} | Standalone admits created: ${admitsCreated} | Total exams: ${totalExams} | Total examupdates: ${totalUpdates}`
  );
  await mongoose.disconnect();
};

importJobs().catch((error) => {
  console.error("Job import failed:", error);
  process.exit(1);
});
