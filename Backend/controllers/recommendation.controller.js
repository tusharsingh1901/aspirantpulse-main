import { generateRecommendations } from "../services/recommendation.service.js";

export const getPersonalizedRecommendations = async (req, res) => {
    try {
        const userId = req.user._id;
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 16;
        const parsedMinScore = parseInt(req.query.minScore, 10);
        const minScore = Number.isFinite(parsedMinScore) ? parsedMinScore : undefined;

        const options = {
            page,
            limit,
            minScore,
            sort: { createdAt: -1 }
        };

        const recommendations = await generateRecommendations(userId, options);

        res.status(200).json({
            success: true,
            data: recommendations,
            message: 'Recommendations fetched successfully'
        });
    } catch (error) {
        console.error('Error getting recommendations:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Error getting recommendations',
            error: error.message 
        });
    }
};
