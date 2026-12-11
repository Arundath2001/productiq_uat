import mongoose from "mongoose";

const userSchema = mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        minlength: 3,
        maxlength: 30
    },
    password: {
        type: String,
        required: true,
        minlength: 8
    },
    companyCode: {
        type: String,
        default: null,
        required: false
    },
    role: {
        type: String,
        required: true,
        enum: ['employee', 'client', 'admin']
    },
    privilege: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Privilege",
        default: null
    },
    position: {
        type: String,
        required: function () {
            return this.role === 'employee';
        }
    },
    cargoTypes: {
        type: [String],
        enum: ['air', 'sea'],
        required: function () {
            return this.role === 'employee';
        },
        validate: {
            validator: function (types) {
                if (this.role === 'employee') {
                    return types && types.length > 0;
                }
                return true;
            },
            message: 'Employee must have at least one cargo type assigned'

        }
    },
    phoneNumber: {
        type: String,
        required: function () {
            return this.role === 'client';
        },
        validate: {
            validator: function (phone) {
                if (this.role === 'client' && phone) {
                    return /^[\+]?[0-9][\d\s]{0,15}$/.test(phone);
                }
                return true;
            },
            message: 'Please enter a valid phone number'
        }
    },
    countryCode: {
        type: String,
        required: function () {
            return this.role === 'client' && this.approvalStatus !== 'rejected';
        }
    },
    email: {
        type: String,
        required: function () {
            return this.role === 'client';
        },
        unique: true,
        sparse: true,
        validate: {
            validator: function (email) {
                if (email) {
                    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
                }
                return true;
            },
            message: 'Please enter a valid email address'
        }
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: function () {
            return this.role !== "admin" && this.role !== "client";
        }
    },
    branchId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Branch",
        required: function () {
            return this.role === 'employee';
        }
    },
    accessibleBranches: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Branch"
    }],
    expoPushTokens: [{
        token: {
            type: String,
            required: true
        },
        deviceId: {
            type: String,
            required: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],
    approvalStatus: {
        type: String,
        default: function () {
            return this.role === 'client' ? 'pending' : 'approved';
        },
        enum: ['pending', 'approved', 'rejected']
    },
    approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    approvedAt: {
        type: Date,
        default: null
    },
    rejectedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    rejectedAt: {
        type: Date,
        default: null
    },
    rejectionMessage: {
        type: String,
        default: null,
        maxlength: 500
    },
    approvalNotes: {
        type: String,
        default: null,
        maxlength: 500
    }
}, {
    timestamps: true
});

userSchema.index({ role: 1 });
userSchema.index({ privilege: 1 });
userSchema.index({ approvalStatus: 1 });
userSchema.index({ countryCode: 1 });
userSchema.index({ branchId: 1 });

userSchema.virtual('needsApproval').get(function () {
    return this.role === 'client' && this.approvalStatus === 'pending';
});

userSchema.virtual('isApproved').get(function () {
    return this.approvalStatus === 'approved';
});

userSchema.virtual('isRejected').get(function () {
    return this.approvalStatus === 'rejected';
});

userSchema.methods.belongsToBranch = function (branchId) {
    return this.branchId && this.branchId.toString() === branchId.toString();
};

const User = mongoose.model("User", userSchema);

export default User;
