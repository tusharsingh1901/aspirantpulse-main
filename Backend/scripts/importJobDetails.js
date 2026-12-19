import { readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../db/index.js";
import Exam from "../models/exam.model.js";
import ExamUpdate from "../models/examUpdate.model.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, "../.env") });

const JOBS_FILE = resolve(__dirname, "data/jobs_master.json");
const ADMIT_FILE = resolve(__dirname, "data/admit_master.json");

const COMPETITOR_RE = /sarkariresult|freejobalert|sarkariexam|sarkarijob/i;

const OFFICIAL_PORTAL_PATTERNS = [
  [/\bupsc\b/i, "https://upsc.gov.in/"],
  [/\bssc\b|staff selection/i, "https://ssc.gov.in/"],
  [/\bibps\b/i, "https://www.ibps.in/"],
  [/\bsbi\b|state bank of india/i, "https://sbi.co.in/web/careers"],
  [/\brbi\b|reserve bank/i, "https://opportunities.rbi.org.in/"],
  [/\brrb\b|railway|rrc\b/i, "https://www.rrbcdg.gov.in/"],
  [/\buppsc\b/i, "https://uppsc.up.nic.in/"],
  [/\bupsssc\b/i, "https://upsssc.gov.in/"],
  [/\bup police\b|uppbpb/i, "https://uppbpb.gov.in/"],
  [/\bupessc\b/i, "https://upessc.up.gov.in/"],
  [/\bbpsc\b/i, "https://www.bpsc.bih.nic.in/"],
  [/\bbpssc\b/i, "https://bpssc.bihar.gov.in/"],
  [/\bcsbc\b/i, "https://csbc.bihar.gov.in/"],
  [/\bpatna high court\b/i, "https://patnahighcourt.gov.in/"],
  [/\ballahabad high court\b/i, "https://www.allahabadhighcourt.in/"],
  [/\bmppsc\b/i, "https://mppsc.mp.gov.in/"],
  [/\bmpesb\b/i, "https://esb.mp.gov.in/"],
  [/\bcgpsc\b/i, "https://psc.cg.gov.in/"],
  [/\brpsc\b/i, "https://rpsc.rajasthan.gov.in/"],
  [/\brssb\b|\brsmssb\b/i, "https://rssb.rajasthan.gov.in/"],
  [/\bukpsc\b/i, "https://psc.uk.gov.in/"],
  [/\buksssc\b/i, "https://sssc.uk.gov.in/"],
  [/\bhppsc\b/i, "https://www.hppsc.hp.gov.in/"],
  [/\bmpsc\b/i, "https://mpsc.gov.in/"],
  [/\bwbpsc\b/i, "https://psc.wb.gov.in/"],
  [/\btnpsc\b/i, "https://www.tnpsc.gov.in/"],
  [/\bjssc\b/i, "https://jssc.nic.in/"],
  [/\bjpsc\b/i, "https://www.jpsc.gov.in/"],
  [/\bhssc\b/i, "https://www.hssc.gov.in/"],
  [/\bhpsc\b/i, "https://hpsc.gov.in/"],
  [/\bdsssb\b/i, "https://dsssb.delhi.gov.in/"],
  [/\bnta\b|ugc net|ctet/i, "https://www.nta.ac.in/"],
  [/\baiims\b|norcet/i, "https://www.aiimsexams.ac.in/"],
  [/\bisro\b/i, "https://www.isro.gov.in/Careers.html"],
  [/\bnbems\b/i, "https://natboard.edu.in/"],
  [/\bindia post\b|\bgds\b/i, "https://indiapostgdsonline.gov.in/"],
  [/\bbseb\b|\bsav bihar\b/i, "https://secondary.biharboardonline.com/"],
  [/\bcbse\b/i, "https://www.cbse.gov.in/"],
  [/\bterritorial army\b/i, "https://www.indianarmy.nic.in/"],
  [/\blic hfl\b|lic housing/i, "https://www.lichousing.com/"],
  [/\bnalco\b/i, "https://nalcoindia.com/"],
  [/\bssb\b|sashastra seema/i, "https://recruitment.ssb.gov.in/"],
  [/\bnicl\b|national insurance/i, "https://nationalinsurance.nic.co.in/"],
  [/\bongc\b/i, "https://ongcindia.com/"],
  [/\bkvs\b|\bnvs\b|kendriya vidyalaya/i, "https://kvsangathan.nic.in/"],
  [/\bunion bank\b/i, "https://www.unionbankofindia.co.in/"],
  [/\bdelhi high court\b/i, "https://delhihighcourt.nic.in/"],
  [/\butet\b|uttarakhand teacher eligibility/i, "https://ubse.uk.gov.in/"],
  [/\bagniveer\b|vayu intake/i, "https://agnipathvayu.cdac.in/"],
  [/\bindian overseas bank\b|\biob\b/i, "https://www.iob.in/"],
  [/\biit bhu\b/i, "https://www.iitbhu.ac.in/"],
  [/\bpfrda\b/i, "https://www.pfrda.org.in/"],
  [/\bconcor\b/i, "https://www.concorindia.co.in/"],
  [/\brcfl\b/i, "https://www.rcfltd.com/"],
  [/\bcsir\b|\bngri\b/i, "https://www.ngri.res.in/"],
  [/\buiicl\b|united india insurance/i, "https://uiic.co.in/"],
  [/\bbank of india\b|\bboi\b/i, "https://bankofindia.co.in/"],
  [/\bbank of baroda\b/i, "https://www.bankofbaroda.co.in/"],
  [/\banganwadi\b/i, "https://balvikasup.gov.in/"],
];

const inferOfficialPortal = (text) => {
  for (const [pattern, url] of OFFICIAL_PORTAL_PATTERNS) {
    if (pattern.test(text)) return url;
  }
  return "";
};

const isCleanOfficialUrl = (url) =>
  typeof url === "string" && /^https?:\/\//i.test(url.trim()) && !COMPETITOR_RE.test(url);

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

const fmtDate = (d) =>
  d instanceof Date && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    : null;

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

const noticeKind = (item) => {
  const text = `${item.title || ""} ${item.exam_name || ""} ${item.listing_status || ""}`.toLowerCase();
  if (/result/.test(text)) return "result";
  if (/admit card|hall ticket/.test(text)) return "admit_card";
  if (/exam date|interview|dv schedule|document verification|skill test|pe & mt|exam calendar/.test(text)) return "schedule";
  return "update";
};

const inferStatus = (item, dates, isAdmitSource = false) => {
  const text = `${item.title || ""} ${item.listing_status || ""} ${item.admit_card_status || ""}`.toLowerCase();
  if (/result/.test(text)) return "result_out";
  const kind = noticeKind(item);
  if (kind === "admit_card" || (!isAdmitSource && (/admit card|hall ticket/.test(text) || item.admit_links?.length))) {
    return "admit_card";
  }
  if (isAdmitSource && kind === "schedule") {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    if (dates.examDate && dates.examDate < now) return "exam_conducted";
    return "upcoming";
  }
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (dates.applyEnd && dates.applyEnd < now) return "apply_closed";
  if (dates.applyStart && dates.applyStart <= now && (!dates.applyEnd || dates.applyEnd >= now)) return "apply_open";
  if (dates.applyStart && dates.applyStart > now) return "notification_out";
  return "upcoming";
};

const pickOfficialLink = (links, types, labelNeedles) => {
  const clean = (Array.isArray(links) ? links : []).filter((l) => isCleanOfficialUrl(l?.url));
  const byType = clean.find((l) => types.includes((l.type || "").toLowerCase()));
  if (byType) return byType.url.trim();
  const byLabel = clean.find((l) =>
    labelNeedles.some((n) => `${l.label || ""} ${l.url}`.toLowerCase().includes(n))
  );
  return byLabel?.url?.trim() || "";
};

/**
 * Synthesizes an original, factual overview from structured fields ONLY
 * (never copying competitor prose verbatim).
 */
const buildOriginalDescriptionMd = (item, { board, state, dates, isAdmitSource }) => {
  const org = item.organization || board;
  const name = item.exam_name || item.title;
  const sections = [];

  if (isAdmitSource) {
    const examDateStr = fmtDate(dates.examDate);
    const kind = noticeKind(item);
    let lead;
    if (kind === "result") {
      lead = `${org} has published a result update for ${name}. Check the official portal for the merit list and next steps.`;
    } else if (kind === "admit_card") {
      lead = examDateStr
        ? `${org} has released the admit card for ${name}. The exam is scheduled around ${examDateStr}.`
        : `${org} has released the admit card for ${name}. Registered candidates can download the hall ticket from the official portal.`;
    } else if (kind === "schedule") {
      lead = examDateStr
        ? `${org} has published the schedule for ${name}. The listed date is ${examDateStr}. Confirm the final timing on the official notice.`
        : `${org} has published a schedule update for ${name}. Confirm the date and reporting instructions on the official portal.`;
    } else {
      lead = `${org} has published an update for ${name}. Use the official portal for the latest notice.`;
    }
    sections.push(lead);
  } else {
    const postsPart = item.total_posts ? ` covering ${Number(item.total_posts).toLocaleString("en-IN")} vacancies` : "";
    const advtPart = item.advertisement_no ? ` (Advertisement No. ${item.advertisement_no})` : "";
    const statePart = state ? ` for ${state}` : "";
    const applyStartStr = fmtDate(dates.applyStart);
    const applyEndStr = fmtDate(dates.applyEnd);
    const windowPart = applyStartStr && applyEndStr
      ? ` Online applications are scheduled from ${applyStartStr} to ${applyEndStr}.`
      : applyEndStr
        ? ` The last date to submit applications is ${applyEndStr}.`
        : "";
    sections.push(`${org} has announced ${name}${postsPart}${statePart}${advtPart}.${windowPart}`);
  }

  // Application fees breakdown (from jobs_master)
  if (Array.isArray(item.fees) && item.fees.length) {
    const feeLines = item.fees
      .filter((f) => f.note || f.amount_text)
      .slice(0, 6)
      .map((f) => `- **${f.note || (f.categories || []).join(" / ")}:** ${f.amount_text || `₹${f.amount_inr}`}`);
    if (feeLines.length) {
      sections.push(`### Application Fee\n${feeLines.join("\n")}`);
    }
  }

  // Vacancy breakdown (from jobs_master)
  if (Array.isArray(item.vacancies) && item.vacancies.length) {
    const vacLines = item.vacancies
      .filter((v) => v.post_name)
      .slice(0, 8)
      .map((v) => `- **${v.post_name}**${v.posts ? `: ${Number(v.posts).toLocaleString("en-IN")} posts` : ""}`);
    if (vacLines.length) {
      sections.push(`### Post / Category Breakdown\n${vacLines.join("\n")}`);
    }
  }

  // Admit card instructions (from admit_master)
  if (Array.isArray(item.instructions) && item.instructions.length) {
    const cleanSteps = item.instructions
      .filter((s) => typeof s === "string" && s.trim() && !COMPETITOR_RE.test(s))
      .slice(0, 5)
      .map((s) => `- ${s.trim()}`);
    if (cleanSteps.length) {
      sections.push(`### How to Check & Download\n${cleanSteps.join("\n")}`);
    }
  }

  return sections.join("\n\n");
};

const buildEligibilityMd = (item, { educationRequired, board, state }) => {
  const parts = [];
  const org = item.organization || board;

  if (educationRequired && educationRequired !== "Any") {
    parts.push(`**Minimum qualification:** ${educationRequired} (verify stream/subject criteria in the ${org} notification).`);
  }
  if (item.age && (item.age.min_years || item.age.max_years)) {
    const range = [
      item.age.min_years && `Minimum ${item.age.min_years} years`,
      item.age.max_years && `Maximum ${item.age.max_years} years`,
    ].filter(Boolean).join(" · ");
    parts.push(`**Age limit:** ${range} (category-wise relaxation applies as per government rules).`);
  }
  if (item.total_posts) {
    parts.push(`**Total vacancies announced:** ${Number(item.total_posts).toLocaleString("en-IN")}`);
  }
  const eligLines = (item.vacancies || [])
    .filter((v) => v.eligibility)
    .slice(0, 6)
    .map((v) => `- **${v.post_name || "Post"}:** ${v.eligibility}`);
  if (eligLines.length) {
    parts.push(`### Post-wise Qualification\n${eligLines.join("\n")}`);
  }
  if (parts.length === 0) {
    const scope = state ? `${state} state recruitment` : "central government recruitment";
    parts.push(
      `Eligibility for **${item.exam_name || item.title}** is governed by the official ${org} notification for this ${scope}. Check post-specific degree, age cutoff, and domicile rules on the official portal before applying or appearing.`
    );
  }
  return parts.join("\n\n");
};

const buildExamFaqs = (item, { board, dates, officialPortal, isAdmitSource }) => {
  const name = item.exam_name || item.title;
  const org = item.organization || board;
  const faqs = [];

  if (isAdmitSource) {
    const kind = noticeKind(item);
    if (kind === "admit_card") {
      faqs.push({
        question: `How can I download the ${name} admit card?`,
        answer: officialPortal
          ? `Visit the official ${org} portal (${officialPortal}), log in with your registration number and date of birth, and download the hall ticket.`
          : `Log in to the official ${org} website using your registration number and date of birth to download the hall ticket.`,
      });
    } else {
      faqs.push({
        question: `Where should I verify the ${name} update?`,
        answer: officialPortal
          ? `Confirm this update on the official ${org} portal (${officialPortal}) before you travel or submit any document.`
          : `Confirm this update on the official ${org} website before you travel or submit any document.`,
      });
    }
    if (dates.examDate) {
      faqs.push({
        question: `When is the ${name} exam scheduled?`,
        answer: `The listed date is ${fmtDate(dates.examDate)}. Always confirm shift timing and the reporting centre on the official notice.`,
      });
    }
  } else {
    if (dates.applyEnd) {
      faqs.push({
        question: `What is the last date to apply for ${name}?`,
        answer: `Online applications close on ${fmtDate(dates.applyEnd)}. Complete fee payment and form submission before the deadline on the ${org} portal.`,
      });
    }
    if (item.total_posts) {
      faqs.push({
        question: `How many vacancies are announced in ${name}?`,
        answer: `${org} has announced ${Number(item.total_posts).toLocaleString("en-IN")} total posts in this recruitment cycle.`,
      });
    }
    if (Array.isArray(item.fees) && item.fees.length) {
      const feeSummary = item.fees
        .slice(0, 3)
        .map((f) => `${f.note || "Category"}: ${f.amount_text || `₹${f.amount_inr}`}`)
        .join("; ");
      faqs.push({
        question: `What is the application fee for ${name}?`,
        answer: feeSummary,
      });
    }
  }
  return faqs;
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
  const fallbackPortal = inferOfficialPortal(blob);

  const notificationUrl =
    pickOfficialLink(allLinks, ["notification", "official_website"], ["notification", "official", ".gov.", ".nic."]) ||
    fallbackPortal;
  const applyUrl =
    pickOfficialLink(allLinks, ["apply", "registration"], ["apply", "registration"]) ||
    notificationUrl;
  const admitUrl =
    pickOfficialLink(allLinks, ["admit_card"], ["admit", "hall ticket"]) ||
    (isAdmitSource ? notificationUrl : "");
  const resultUrl =
    pickOfficialLink(allLinks, ["result"], ["result", "merit"]);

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
      detailedDescription_md: buildOriginalDescriptionMd(item, { board, state, dates, isAdmitSource }),
      eligibilityDescription_md: buildEligibilityMd(item, { educationRequired, board, state }),
      faqs: buildExamFaqs(item, { board, dates, officialPortal: notificationUrl, isAdmitSource }),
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

  // 1. Parent job notifications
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

  // 2. Admit-card notices: link to parent Exam when found, else create + attach ExamUpdate
  const admitPayload = JSON.parse(readFileSync(ADMIT_FILE, "utf8"));
  const admitRecords = Array.isArray(admitPayload) ? admitPayload : (admitPayload.items || []);

  for (const item of admitRecords) {
    const mapped = mapRecord(item, { isAdmitSource: true });
    if (!mapped) continue;
    let parent = await Exam.findOne({ tags: { $in: [mapped.sourceKey, mapped.canonicalKey] } });

    if (parent) {
      const updateSet = {
        status: mapped.exam.status,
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

    const updateType = mapped.exam.status === "result_out" ? "result" : mapped.exam.status === "admit_card" ? "admit_card" : "other";
    await ExamUpdate.updateOne(
      { examId: parent._id, type: updateType, title: mapped.exam.examName },
      {
        $set: {
          examId: parent._id,
          type: updateType,
          title: mapped.exam.examName,
          body: mapped.exam.detailedDescription_md.split("\n\n")[0] || "",
          officialUrl: mapped.exam.officialLinks.admitCard || mapped.exam.officialLinks.notification || "",
          publishedAt: mapped.exam.dates.notificationDate || new Date(),
        },
      },
      { upsert: true }
    );
  }

  const totalExams = await Exam.countDocuments();
  const totalUpdates = await ExamUpdate.countDocuments();
  console.log(
    `Done. Jobs upserted: ${jobsUpserted} | Admits linked: ${admitsLinked} | Standalone admits: ${admitsCreated} | Total exams: ${totalExams} | Total examupdates: ${totalUpdates}`
  );
  await mongoose.disconnect();
};

importJobs().catch((error) => {
  console.error("Job import failed:", error);
  process.exit(1);
});
