import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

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
            match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email format"],
        },
        password: {
            type: String,
            required: function () {
                return this.authProvider !== "google";
            },
            minlength: 6,
        },
        googleId: {
            type: String,
            unique: true,
            sparse: true,
        },
        authProvider: {
            type: String,
            enum: ["local", "google"],
            default: "local",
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
            ref: 'Schemesv2',
        },

        followedExams: {
            type: [mongoose.Schema.Types.ObjectId],
            ref: "Exam",
            default: [],
        },

        alertPrefs: {
            email: {
                type: Boolean,
                default: true,
            },
            inApp: {
                type: Boolean,
                default: true,
            },
        },

        gender: {
            type: String,
            enum: ['male', 'female', 'other'],
        },

        education: {
            type: String,
        },

        occupation: {
            type: String,
        },

        residence: {
            type: String,
            enum: ['Rural', 'Urban', 'Both / Semi-urban'],
        },

    },

    { timestamps: true }
);

// Hash password before saving user
userSchema.pre("save", async function (next) {
    try {
        if (this.isModified("password") && this.password) {
            this.password = await bcrypt.hash(this.password, 10);
        }
        next();
    } catch (error) {
        next(error);
    }
});


// Compare password with hashed password
userSchema.methods.isPasswordCorrect = async function (candidatePassword) {
    try {
        return await bcrypt.compare(candidatePassword, this.password);
    } catch (error) {
        throw error;
    }
};


// Generate access token
userSchema.methods.generateAccessToken = async function () {
    return jwt.sign(
        {
            _id: this._id,
            // username: this.username,
            email: this.email,
            name: this.name,
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn: process.env.ACCESS_TOKEN_EXPIRY,
        }
    );
};


// Generate refresh token
userSchema.methods.generateRefreshToken = async function () {
    return jwt.sign(
        {
            _id: this._id,
        },
        process.env.REFRESH_TOKEN_SECRET,
        {
            expiresIn: process.env.REFRESH_TOKEN_EXPIRY,
        }
    );
};

const User = mongoose.model("User", userSchema);

export default User;