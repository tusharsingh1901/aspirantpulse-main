import { Schema, model } from "mongoose";

const recruitmentSchema = new Schema(
  {
    recruitment_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    recruitment_details: { type: Schema.Types.Mixed, default: {} },
    application: { type: Schema.Types.Mixed, default: {} },
    notification: { type: Schema.Types.Mixed, default: {} },
    posts: { type: [Schema.Types.Mixed], default: [] },
    source_information: { type: Schema.Types.Mixed, default: {} },
    data_metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
);

recruitmentSchema.index({ "recruitment_details.title": "text", "recruitment_details.short_title": "text" });
recruitmentSchema.index({ "recruitment_details.status": 1 });
recruitmentSchema.index({ "source_information.source_url": 1 });

const Recruitment = model("Recruitment", recruitmentSchema);

export default Recruitment;
