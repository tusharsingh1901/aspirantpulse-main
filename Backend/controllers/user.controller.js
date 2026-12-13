import User from "../models/user.model.js";
import { generateAccessAndRefreshToken } from "../helper/generateAccessAndRefreshToken.js";
import jwt from "jsonwebtoken";

const getAuthCookieOptions = () => {
    const isProduction = process.env.NODE_ENV === "production";
    return {
        httpOnly: true,
        // Browsers reject SameSite=None without Secure — use Lax in local HTTP dev
        secure: isProduction,
        sameSite: isProduction ? "None" : "Lax",
    };
};

const sendAuthSuccess = async (res, userId, message) => {
    const { accessToken, newRefreshToken: refreshToken } =
        await generateAccessAndRefreshToken(userId);

    let userDetails = await User.findById(userId).select("-password -refreshToken");
    userDetails = { ...userDetails.toObject(), accessToken };

    const options = getAuthCookieOptions();

    return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json({
            message,
            user: userDetails,
            status: 200,
            success: true,
        });
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const verifyGoogleAccessToken = async (accessToken) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
        const error = new Error("Google sign-in is not configured");
        error.status = 503;
        throw error;
    }

    const [tokenInfoRes, userInfoRes] = await Promise.all([
        fetch("https://oauth2.googleapis.com/tokeninfo", {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                Authorization: `Bearer ${accessToken}`,
            },
            body: new URLSearchParams({ access_token: accessToken }),
        }),
        fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
            headers: { Authorization: `Bearer ${accessToken}` },
        }),
    ]);

    if (!tokenInfoRes.ok || !userInfoRes.ok) {
        const error = new Error("Invalid Google token");
        error.status = 401;
        throw error;
    }

    const tokenInfo = await tokenInfoRes.json();
    const profile = await userInfoRes.json();

    if (![tokenInfo.aud, tokenInfo.azp].includes(clientId)) {
        const error = new Error("Google token was not issued for this application");
        error.status = 401;
        throw error;
    }

    const emailVerified = profile.email_verified === true || profile.email_verified === "true";
    if (!profile.email || !emailVerified) {
        const error = new Error("Google account email is not verified");
        error.status = 400;
        throw error;
    }

    return profile;
};

const googleLogin = async (req, res) => {
    try {
        const accessToken = req.body?.accessToken;
        if (!accessToken) {
            return res.status(400).json({
                message: "Google access token is required",
                status: 400,
                success: false,
            });
        }

        const profile = await verifyGoogleAccessToken(accessToken);
        const googleId = profile.sub;
        const email = String(profile.email).toLowerCase().trim();
        const name = (profile.name || profile.given_name || email.split("@")[0]).trim();

        let user = await User.findOne({ googleId });
        if (!user) {
            user = await User.findOne({
                email: { $regex: `^${escapeRegex(email)}$`, $options: "i" },
            });
        }

        if (user) {
            if (!user.googleId) {
                user.googleId = googleId;
                await user.save({ validateBeforeSave: false });
            }
            return sendAuthSuccess(res, user._id, "User logged in successfully");
        }

        const newUser = new User({
            name,
            email,
            googleId,
            authProvider: "google",
        });
        await newUser.save();

        return sendAuthSuccess(res, newUser._id, "User logged in successfully");
    } catch (error) {
        console.error("error while logging in with Google", error);
        const status = error.status || 500;
        return res.status(status).json({
            message: error.message || "Error while logging in with Google",
            status,
            success: false,
        });
    }
};

// signup a new user
const signUp = async (req, res) => {
    try {
        // Destructure the user's data from the request body
        const { name, email, password } = req.body;

        // Check if all fields are provided
        if (!name || !email || !password) {
            return res.status(400).json({
                message: "All fields are required",
                status: 400,
                success: false,
            });
        }

        // Check if the user already exists
        const userExist = await User.findOne({ email: email });
        if (userExist) {
            return res.status(400).json({
                message: "User already exists",
                status: 400,
                success: false,
            });
        }

        // Check for minimum password length
        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters long",
                status: 400,
                success: false,
            });
        }

        // Apply email regex
        const emailRegex = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                message: "Invalid email format",
                status: 400,
                success: false,
            });
        }

        // Create a new user
        const newUser = new User({ name, email, password });
        await newUser.save();

        // fetch user information
        const user = await User.findById(newUser._id).select("-password");

        // Send back the created user's information
        return res.status(201).json({
            message: "User registered successfully",
            user,
            status: 201,
            success: true,
        });
    } catch (error) {
        console.error("error while registering a user", error);
        return res.status(500).json({
            message: "Error while registering a user",
            error: error.message,
            status: 500,
            success: false,
        });
    }
};

// login an existing user
const login = async (req, res) => {
    try {
        // Destructure the user's data from the request body
        const { email, password } = req.body;

        // Check if all fields are provided
        if (!email || !password) {
            return res.status(400).json({
                message: "All fields are required",
                status: 400,
                success: false,
            });
        }

        // Check if the user exists
        const user = await User.findOne({ email: email });
        if (!user) {
            return res.status(400).json({
                message: "User does not exist",
                status: 400,
                success: false,
            });
        }

        if (!user.password) {
            return res.status(400).json({
                message: "This account uses Google sign-in. Please continue with Google.",
                status: 400,
                success: false,
            });
        }

        // Check if the password is correct
        const isMatch = await user.isPasswordCorrect(password);
        if (!isMatch) {
            return res.status(400).json({
                message: "Incorrect password",
                status: 400,
                success: false,
            });
        }

        return sendAuthSuccess(res, user._id, "User logged in successfully");
    } catch (error) {
        console.error("error while logging in a user", error);
        return res.status(500).json({
            message: "Error while logging in a user",
            error: error.message,
            status: 500,
            success: false,
        });
    }
};

// Generate a new access token and using the refresh token
const refreshAccessToken = async (req, res) => {
    try {
        const incomingRefreshToken =
            req.cookies?.refreshToken || req.body?.refreshToken;

        if (!incomingRefreshToken) {
            return res.status(403).json({
                message: "Unauthorized request: Refresh token is required",
                status: 403,
                success: false,
            });
        }

        const decoded = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        );


        const user = await User.findById(decoded?._id);

        if (!user) {
            return res.status(401).json({
                message: "Unauthorized request: Invalid refresh token",
                status: 401,
                success: false,
            });
        }

        if (incomingRefreshToken !== user?.refreshToken) {
            return res.status(403).json({
                message: "Unauthorized request: Refresh token in invalid or expired",
                status: 403,
                success: false,
            });
        }

        const options = getAuthCookieOptions();

        const { accessToken, newRefreshToken } =
            await generateAccessAndRefreshToken(user._id);

        return res
            .status(200)
            .cookie("accessToken", accessToken, options)
            .cookie("refreshToken", newRefreshToken, options)
            .json({
                status: 200,
                data: {
                    accessToken: accessToken,
                },
                message: "Access token was updated successfully",
                success: true,
            });
    } catch (error) {
        console.error("Error refreshing access token:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
            status: 500,
            success: false,
        });
    }
};

// logout a user
const logout = async (req, res) => {
    try {
        const userId = req.user._id;
        await User.findByIdAndUpdate(
            userId,
            {
                // unset is used to remove this field from mongo, it is better than set refrehToken to null or undef
                $unset: {
                    refreshToken: 1,
                },
            },
            {
                new: true,
            }
        );

        const options = getAuthCookieOptions();
        return res
            .status(200)
            .clearCookie("accessToken", options)
            .clearCookie("refreshToken", options)
            .json({
                status: 200,
                message: "User logged out successfully",
                success: true,
            });
    } catch (error) {
        return res.status(403).json({
            message: "Error while logging out a user",
            error: error.message,
            status: 403,
            success: false,
        });
    }
};


const getMe = async (req, res) => {
    try {
        const userId = req.user._id;
        const user = await User.findById(userId).select("-password -refreshToken");
        return res.status(200).json({
            status: 200,
            data: user,
            message: "User details fetched successfully",
            success: true,
        });

    } catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
            status: 500,
            success: false,
        });
    }
};

/*
const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            // Email validation pattern: matches a standard email format
            match: new RegExp(/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/),
        },
        password: {
            type: String,
            required: true,
            minlength: 6,
        },
        phoneNumber: {
            type: String,
        },
        role: {
            type: String,
            enum: ["USER", "ADMIN"],
            default: "USER",
            required: true,
        },

        refreshToken: {
            type: String, // The refresh token itself
            default: null,
        },

        // array of strings
        interests: {
            type: [String],
        },

        incomeGroup: {
            type: String,
            enum: ['EWS', 'General', 'OBC', 'SC', 'ST'],

        },

        state: {
            type: String,
        },

        age: {
            type: Number,
        },

        favorites: {
            type: [mongoose.Schema.Types.ObjectId],
            ref: 'Scheme',
        },

        gender: {
            type: String,
            enum: ['male', 'female', 'other'],
        },

        role: {
            type: String,
            enum: ["USER", "ADMIN"],
            default: "USER",
            required: true,
        },


    },

    { timestamps: true }
);
*/

const ALLOWED_PROFILE_FIELDS = [
    "name",
    "phoneNumber",
    "age",
    "gender",
    "state",
    "interests",
    "education",
    "alertPrefs",
];

const putData = async (req, res) => {
    try {
        const userId = req.user._id;
        const updates = {};

        for (const field of ALLOWED_PROFILE_FIELDS) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (updates.gender) {
            updates.gender = updates.gender.toLowerCase();
        }

        if (updates.alertPrefs && typeof updates.alertPrefs === "object") {
            updates.alertPrefs = {
                email: updates.alertPrefs.email !== false,
                inApp: updates.alertPrefs.inApp !== false,
            };
        }

        const user = await User.findByIdAndUpdate(
            userId,
            updates,
            { new: true, runValidators: true }
        ).select("-password -refreshToken");

        return res.status(200).json({
            status: 200,
            data: user,
            message: "User details updated successfully",
            success: true,
        });
    } catch (error) {
        return res.status(500).json({
            message: "Internal server error",
            error: error.message,
            status: 500,
            success: false,
        });
    }
};


export { signUp, login, googleLogin, refreshAccessToken, logout, getMe, putData };
