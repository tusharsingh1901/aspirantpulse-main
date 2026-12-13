import express from "express";
const router = express.Router();
import { getAllSchemes, getSchemeById, getSchemeByCategory, getFilteredSchemes, getSchemeStats, saveFavoriteSchemes, removeFavoriteSchemes, getFavoriteSchemes } from "../../controllers/schemev2.controller.js";
import { translateSchemeHindi } from "../../controllers/schemeTranslation.controller.js";
import {
  getTranslationStats,
  listTranslations,
  getTranslationById,
  updateHindiTranslation,
  markTranslationReviewed,
  retranslateHindi,
} from "../../controllers/translationReview.controller.js";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import { requireAdmin } from "../../middlewares/admin.middleware.js";

router.get("/stats", getSchemeStats);
router.get("/get-all-schemes", getAllSchemes);
router.get("/get-scheme-by-id/:id", getSchemeById);
router.get("/get-scheme-by-category/:category", getSchemeByCategory);
router.get("/get-filtered-schemes", getFilteredSchemes);
router.post("/save-favorite-schemes", verifyJWT, saveFavoriteSchemes);
router.delete("/remove-favorite-schemes/:id", verifyJWT, removeFavoriteSchemes);
router.get("/get-favorite-schemes", verifyJWT, getFavoriteSchemes);

// Stage 3: queue/run glossary-enforced Hindi draft (admin only)
router.post(
  "/translate-hindi/:id",
  verifyJWT,
  requireAdmin,
  translateSchemeHindi
);

// Stage 4: admin translation review
router.get("/translations/stats", verifyJWT, requireAdmin, getTranslationStats);
router.get("/translations", verifyJWT, requireAdmin, listTranslations);
router.get("/translations/:id", verifyJWT, requireAdmin, getTranslationById);
router.put("/translations/:id", verifyJWT, requireAdmin, updateHindiTranslation);
router.post("/translations/:id/review", verifyJWT, requireAdmin, markTranslationReviewed);
router.post("/translations/:id/retranslate", verifyJWT, requireAdmin, retranslateHindi);

export default router;
