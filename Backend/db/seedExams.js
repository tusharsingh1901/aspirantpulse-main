import dotenv from "dotenv";
import connectDB from "./index.js";
import Exam from "../models/exam.model.js";

dotenv.config();

const samples = [
    {
        examName: "UPSC Civil Services Examination 2026",
        shortTitle: "UPSC CSE 2026",
        board: "UPSC",
        categories: ["Civil Services"],
        level: "Central",
        tags: ["IAS", "IPS", "IFS"],
        status: "upcoming",
        educationRequired: "Graduate",
        dates: {
            notificationDate: new Date("2026-02-11"),
            applyStart: new Date("2026-02-11"),
            applyEnd: new Date("2026-03-04"),
            examDate: new Date("2026-05-24"),
        },
        officialLinks: {
            notification: "https://upsc.gov.in",
            apply: "https://upsconline.nic.in",
        },
        detailedDescription_md:
            "The Civil Services Examination is conducted by UPSC for recruitment to IAS, IPS, IFS and other Group A/B services.",
        eligibilityDescription_md:
            "Indian citizens with a graduate degree. Age typically 21–32 years with category relaxations as per official notification.",
        faqs: [
            { question: "How many attempts are allowed?", answer: "As specified in the official UPSC notification for the year." },
        ],
        documents_required: ["Photo", "Signature", "ID proof", "Degree certificate"],
    },
    {
        examName: "SSC Combined Graduate Level 2026",
        shortTitle: "SSC CGL 2026",
        board: "SSC",
        categories: ["Civil Services"],
        level: "Central",
        tags: ["CGL", "Group B", "Group C"],
        status: "apply_open",
        educationRequired: "Graduate",
        dates: {
            notificationDate: new Date("2026-04-01"),
            applyStart: new Date("2026-04-01"),
            applyEnd: new Date("2026-09-18"),
            examDate: new Date("2026-12-15"),
        },
        officialLinks: {
            notification: "https://ssc.gov.in",
            apply: "https://ssc.gov.in",
        },
        detailedDescription_md:
            "SSC CGL recruits graduates to Group B and Group C posts in various ministries and departments.",
        eligibilityDescription_md: "Bachelor's degree from a recognised university. Age limits vary by post.",
    },
    {
        examName: "IBPS PO / MT CRP XV",
        shortTitle: "IBPS PO 2026",
        board: "IBPS",
        categories: ["Banking"],
        level: "Central",
        tags: ["PO", "Banking"],
        status: "apply_open",
        educationRequired: "Graduate",
        dates: {
            notificationDate: new Date("2026-07-01"),
            applyStart: new Date("2026-07-01"),
            applyEnd: new Date("2026-09-14"),
            examDate: new Date("2026-10-20"),
        },
        officialLinks: {
            notification: "https://www.ibps.in",
            apply: "https://www.ibps.in",
        },
        detailedDescription_md: "Common Recruitment Process for Probationary Officers / Management Trainees in participating public sector banks.",
        eligibilityDescription_md: "Graduate in any discipline. Age as per IBPS notification.",
    },
    {
        examName: "SBI Clerk Junior Associate 2026",
        shortTitle: "SBI Clerk 2026",
        board: "SBI",
        categories: ["Banking"],
        level: "Central",
        tags: ["Clerk", "Junior Associate"],
        status: "apply_open",
        educationRequired: "Graduate",
        dates: {
            notificationDate: new Date("2026-09-12"),
            applyStart: new Date("2026-09-12"),
            applyEnd: new Date("2026-09-24"),
        },
        officialLinks: {
            notification: "https://sbi.co.in/web/careers",
            apply: "https://sbi.co.in/web/careers",
        },
        detailedDescription_md: "Recruitment of Junior Associates (Customer Support & Sales) in State Bank of India.",
        eligibilityDescription_md: "Graduation in any discipline. Local language requirement may apply.",
    },
    {
        examName: "RRB NTPC Undergraduate 2026",
        shortTitle: "RRB NTPC UG",
        board: "RRB",
        categories: ["Railways"],
        level: "Central",
        tags: ["NTPC", "Railway"],
        status: "admit_card",
        educationRequired: "12th Pass",
        dates: {
            notificationDate: new Date("2025-09-14"),
            applyStart: new Date("2025-09-14"),
            applyEnd: new Date("2025-10-20"),
            examDate: new Date("2026-06-10"),
            admitCardDate: new Date("2026-05-25"),
        },
        officialLinks: {
            notification: "https://www.rrbcdg.gov.in",
            admitCard: "https://www.rrbcdg.gov.in",
        },
        detailedDescription_md: "Non-Technical Popular Categories (Undergraduate) recruitment for Indian Railways.",
        eligibilityDescription_md: "12th pass from a recognised board. Age limits as per RRB notification.",
    },
    {
        examName: "UPPSC Combined State / Upper Subordinate 2026",
        shortTitle: "UPPSC PCS 2026",
        board: "StatePSC",
        categories: ["Civil Services"],
        level: "State",
        state: "Uttar Pradesh",
        tags: ["PCS", "UPPSC"],
        status: "upcoming",
        educationRequired: "Graduate",
        dates: {
            notificationDate: new Date("2026-03-01"),
            applyStart: new Date("2026-03-01"),
            applyEnd: new Date("2026-03-31"),
        },
        officialLinks: {
            notification: "https://uppsc.up.nic.in",
            apply: "https://uppsc.up.nic.in",
        },
        detailedDescription_md: "Combined State / Upper Subordinate Services Examination conducted by UPPSC.",
        eligibilityDescription_md: "Graduate. Domicile and age rules as per UPPSC notification.",
    },
    {
        examName: "CTET July 2026",
        shortTitle: "CTET 2026",
        board: "Other",
        categories: ["Teaching"],
        level: "Central",
        tags: ["CTET", "Teacher"],
        status: "upcoming",
        educationRequired: "12th Pass",
        dates: {
            notificationDate: new Date("2026-04-15"),
            applyStart: new Date("2026-04-15"),
            applyEnd: new Date("2026-05-15"),
            examDate: new Date("2026-07-07"),
        },
        officialLinks: {
            notification: "https://ctet.nic.in",
            apply: "https://ctet.nic.in",
        },
        detailedDescription_md: "Central Teacher Eligibility Test for classes I–VIII.",
        eligibilityDescription_md: "As per NCTE norms for Paper I and Paper II.",
    },
    {
        examName: "IBPS RRB Office Assistant 2026",
        shortTitle: "IBPS RRB Clerk",
        board: "IBPS",
        categories: ["Banking"],
        level: "Central",
        tags: ["RRB", "Clerk"],
        status: "result_out",
        educationRequired: "Graduate",
        dates: {
            notificationDate: new Date("2025-06-01"),
            applyEnd: new Date("2025-06-21"),
            examDate: new Date("2025-08-10"),
            resultDate: new Date("2026-01-15"),
        },
        officialLinks: {
            result: "https://www.ibps.in",
        },
        detailedDescription_md: "Office Assistant (Multipurpose) posts in Regional Rural Banks.",
        eligibilityDescription_md: "Graduate with local language proficiency as notified.",
    },
];

const seedExams = async () => {
    try {
        await connectDB();
        const existing = await Exam.countDocuments();
        if (existing > 0) {
            console.log(`Exams already present (${existing}). Skipping seed.`);
            process.exit(0);
        }
        await Exam.insertMany(samples);
        console.log(`Seeded ${samples.length} exams.`);
        process.exit(0);
    } catch (error) {
        console.error("Exam seed failed:", error);
        process.exit(1);
    }
};

seedExams();
