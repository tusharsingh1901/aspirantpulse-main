import Schemev2 from "../models/schemev2.model.js";
import User from "../models/user.model.js";
import mongoose from "mongoose";
import {
    applyContentToScheme,
    getSchemeContent,
    localizeSchemeDocs,
} from "../services/schemeContent.service.js";

const resolveLocaleOptions = (req) => {
    const locale = (req.query.lang || req.query.locale || "en").toLowerCase();
    // Public Hindi: only serve reviewed translations (drafts stay admin-only)
    const requireReviewed =
        req.query.reviewedOnly === "true" ||
        (locale !== "en" && req.query.reviewedOnly !== "false");
    return { locale, requireReviewed };
};

const CATEGORY_MAP = {
    Agriculture: "Agriculture,Rural & Environment",
    Healthcare: "Health & Wellness",
    Housing: "Housing & Shelter",
    Entrepreneurship: "Business & Entrepreneurship",
};

/** Map imported/sample field names to the shape the frontend expects */
const normalizeScheme = (doc) => {
    if (!doc) return doc;
    const raw = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };

    const schemeName = raw.schemeName || raw.scheme_name || "";
    const schemeShortTitle =
        raw.schemeShortTitle || raw.scheme_id || raw.schemeShortTitle || schemeName.slice(0, 40);
    const categoryValue = raw.category;
    const mappedCategory = CATEGORY_MAP[categoryValue] || categoryValue;
    const schemeCategory =
        (raw.schemeCategory && raw.schemeCategory.length > 0)
            ? raw.schemeCategory
            : (mappedCategory ? [mappedCategory] : []);

    const isAllIndia = !raw.state || raw.state === "All India";
    const level = raw.level || (isAllIndia ? "Central" : "State");
    const state = raw.level ? raw.state : (isAllIndia ? null : raw.state);

    const detailedDescription_md =
        raw.detailedDescription_md ||
        (raw.benefit ? `${schemeName}. Benefit: ${raw.benefit}` : "") ||
        "";

    const eligibilityDescription_md =
        raw.eligibilityDescription_md || raw.eligibility || "";

    const nodalMinistryName = raw.nodalMinistryName || raw.ministry || null;

    const tags =
        (raw.tags && raw.tags.length > 0)
            ? raw.tags
            : (categoryValue ? [categoryValue] : []);

    const benefits =
        (raw.benefits && raw.benefits.length > 0)
            ? raw.benefits
            : (raw.benefit
                ? [{ type: "paragraph", children: [{ text: raw.benefit }] }]
                : []);

    const applicationProcess =
        (raw.applicationProcess && raw.applicationProcess.length > 0)
            ? raw.applicationProcess
            : (raw.application_mode
                ? [{ mode: raw.application_mode, process: [] }]
                : []);

    const references =
        (raw.references && raw.references.length > 0)
            ? raw.references
            : (raw.official_website
                ? [{ title: "Official Website", url: raw.official_website }]
                : []);

    return {
        ...raw,
        schemeName,
        schemeShortTitle,
        level,
        state,
        nodalMinistryName,
        schemeCategory,
        tags,
        detailedDescription_md,
        eligibilityDescription_md,
        benefits,
        applicationProcess,
        references,
        faqs: raw.faqs || [],
        documents_required: raw.documents_required || [],
    };
};

const normalizeSchemes = (docs) => (docs || []).map(normalizeScheme);

const buildCategoryFilter = (category) => {
    const categoriesArray = category.split(',').map((c) => c.trim()).filter(Boolean);
    const aliases = categoriesArray.flatMap((c) => {
        const reverse = Object.entries(CATEGORY_MAP).find(([, v]) => v === c);
        return reverse ? [c, reverse[0]] : [c];
    });
    return {
        $or: [
            { schemeCategory: { $in: aliases } },
            { category: { $in: aliases } },
        ],
    };
};

const buildEligibilityFilter = (field, value) => ({
    $or: [
        { [field]: { $in: [value] } },
        { [field]: { $exists: false } },
        { [field]: { $size: 0 } },
        { [field]: null },
    ],
});

const normalizeGender = (gender) => (gender ? gender.toLowerCase() : gender);

const getAllSchemes = async (req, res) => {
    try {
        const { page = 1, limit = 9 } = req.query;
        const { locale, requireReviewed } = resolveLocaleOptions(req);
        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { createdAt: -1 },
            lean: true,
        };

        const schemes = await Schemev2.paginate({}, options);
        const localized = await localizeSchemeDocs(schemes.docs, locale, {
            requireReviewed,
        });
        res.status(200).json({
            schemes: normalizeSchemes(localized),
            totalPages: schemes.totalPages,
            currentPage: schemes.page,
            totalSchemes: schemes.totalDocs,
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getSchemeById = async (req, res) => {
    try {
        const { locale, requireReviewed } = resolveLocaleOptions(req);

        const {
            scheme,
            content,
            requestedLocale,
            servedLocale,
            isFallback,
            isReviewed,
        } = await getSchemeContent(req.params.id, locale, { requireReviewed });

        const normalized = normalizeScheme(
            applyContentToScheme(scheme, content, {
                requestedLocale,
                servedLocale,
                isFallback,
                isReviewed,
            })
        );

        res.status(200).json(normalized);
    } catch (error) {
        if (error.statusCode === 404) {
            return res.status(404).json({ message: "Scheme not found" });
        }
        res.status(404).json({ message: "Scheme not found" });
    }
};

const getSchemeByCategory = async (req, res) => {
    try {
        const { page = 1, limit = 9 } = req.query;
        const { locale, requireReviewed } = resolveLocaleOptions(req);
        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { createdAt: -1 },
            lean: true,
        };

        const schemes = await Schemev2.paginate(
            buildCategoryFilter(req.params.category),
            options
        );
        const localized = await localizeSchemeDocs(schemes.docs, locale, {
            requireReviewed,
        });
        res.status(200).json({
            schemes: normalizeSchemes(localized),
            totalPages: schemes.totalPages,
            currentPage: schemes.page,
            totalSchemes: schemes.totalDocs,
        });
    } catch (error) {
        res.status(404).json({ message: "Category not found" });
    }
};

const getFilteredSchemes = async (req, res) => {
    try {
        const { page = 1, limit = 9 } = req.query;
        const { locale, requireReviewed } = resolveLocaleOptions(req);
        const {
            search, openDate, closeDate, state, nodalMinistryName, level,
            category, tags, schemeName, gender, incomeGroup,
        } = req.query;

        const andConditions = [];

        if (search) {
            andConditions.push({
                $or: [
                    { state: { $eq: search } },
                    { nodalMinistryName: { $regex: search, $options: 'i' } },
                    { ministry: { $regex: search, $options: 'i' } },
                    { schemeName: { $regex: search, $options: 'i' } },
                    { scheme_name: { $regex: search, $options: 'i' } },
                    { schemeShortTitle: { $regex: search, $options: 'i' } },
                    { tags: { $in: [search] } },
                    { level: { $eq: search } },
                    { schemeCategory: { $regex: search, $options: 'i' } },
                    { category: { $regex: search, $options: 'i' } },
                    { detailedDescription_md: { $regex: search, $options: 'i' } },
                    { benefit: { $regex: search, $options: 'i' } },
                ],
            });
        }

        if (openDate || closeDate) {
            const dateConditions = [];
            if (openDate) {
                dateConditions.push({ openDate: { $gte: new Date(openDate) } });
            }
            if (closeDate) {
                dateConditions.push({ closeDate: { $lte: new Date(closeDate) } });
            }
            dateConditions.push({ openDate: null });
            dateConditions.push({ closeDate: null });
            andConditions.push({ $or: dateConditions });
        }

        if (schemeName) {
            andConditions.push({
                $or: [
                    { schemeName: { $regex: schemeName, $options: 'i' } },
                    { scheme_name: { $regex: schemeName, $options: 'i' } },
                    { schemeShortTitle: { $regex: schemeName, $options: 'i' } },
                ],
            });
        }

        if (category) {
            andConditions.push(buildCategoryFilter(category));
        }

        if (gender) {
            andConditions.push(buildEligibilityFilter('eligibleGenders', normalizeGender(gender)));
        }

        if (incomeGroup) {
            andConditions.push(buildEligibilityFilter('eligibleIncomeGroups', incomeGroup));
        }

        const filter = {};
        if (andConditions.length > 0) {
            filter.$and = andConditions;
        }

        if (state) {
            andConditions.push({
                $or: [
                    { state },
                    { state: "All India" },
                    { state: null },
                ],
            });
            filter.$and = andConditions;
        }
        if (nodalMinistryName) filter.nodalMinistryName = nodalMinistryName;
        if (level) filter.level = level;

        if (tags) {
            const tagsArray = tags.split(',').map((t) => t.trim()).filter(Boolean);
            filter.tags = { $in: tagsArray };
        }

        const options = {
            page: parseInt(page),
            limit: parseInt(limit),
            sort: { createdAt: -1 },
            lean: true,
        };

        const schemes = await Schemev2.paginate(filter, options);
        const localized = await localizeSchemeDocs(schemes.docs, locale, {
            requireReviewed,
        });
        res.status(200).json({
            schemes: normalizeSchemes(localized),
            totalPages: schemes.totalPages,
            currentPage: schemes.page,
            totalSchemes: schemes.totalDocs,
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error retrieving filtered schemes", error: err.message });
    }
};

const getSchemeStats = async (req, res) => {
    try {
        const [total, central, state] = await Promise.all([
            Schemev2.countDocuments(),
            Schemev2.countDocuments({ level: 'Central' }),
            Schemev2.countDocuments({ level: { $in: ['State', 'State/ UT'] } }),
        ]);

        res.status(200).json({ total, central, state });
    } catch (error) {
        res.status(500).json({ message: "Error fetching scheme stats", error: error.message });
    }
};

const saveFavoriteSchemes = async (req, res) => {
    try {
        const userId = req.user._id;
        const { schemeId } = req.body;

        if (!schemeId) {
            return res.status(400).json({ message: "schemeId is required" });
        }

        if (!mongoose.Types.ObjectId.isValid(schemeId)) {
            return res.status(400).json({ message: "Invalid schemeId" });
        }

        const schemeObjectId = new mongoose.Types.ObjectId(schemeId);

        const scheme = await Schemev2.findById(schemeObjectId);
        if (!scheme) {
            return res.status(404).json({ message: "Scheme not found" });
        }

        await User.findByIdAndUpdate(
            userId,
            { $addToSet: { favorites: schemeObjectId } },
            { new: true }
        );

        res.status(200).json({ message: "Favorite schemes saved successfully" });
    } catch (error) {
        console.error("Error saving favorite schemes:", error);
        res.status(500).json({ message: "Error saving favorite schemes" });
    }
};

const removeFavoriteSchemes = async (req, res) => {
    try {
        const userId = req.user._id;
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Invalid scheme id" });
        }

        const schemeObjectId = new mongoose.Types.ObjectId(id);

        const user = await User.findByIdAndUpdate(
            userId,
            { $pull: { favorites: schemeObjectId } },
            { new: true }
        );

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json({
            success: true,
            message: "Scheme removed from favorites",
        });
    } catch (error) {
        console.error("Error removing favorite scheme:", error);
        res.status(500).json({
            success: false,
            message: "Error removing favorite scheme",
        });
    }
};

const getFavoriteSchemes = async (req, res) => {
    try {
        const userId = req.user._id;
        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json(user.favorites.map((fav) => String(fav)));
    } catch (error) {
        console.error("Error retrieving favorite schemes:", error);
        res.status(500).json({ message: "Error retrieving favorite schemes" });
    }
};

export {
    getAllSchemes,
    getSchemeById,
    getSchemeByCategory,
    getFilteredSchemes,
    getSchemeStats,
    saveFavoriteSchemes,
    removeFavoriteSchemes,
    getFavoriteSchemes,
};
