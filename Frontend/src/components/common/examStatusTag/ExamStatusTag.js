import { getActionTone } from "../../../utils/examAction";

const TONE_CLASS = {
  open: "tag--open",
  urgent: "tag--urgent",
  critical: "",
  admit: "",
  result: "",
  upcoming: "",
};

const ExamStatusTag = ({ exam, className = "" }) => {
  const tone = getActionTone(exam);
  return <span className={`tag ${TONE_CLASS[tone.tone] || ""} ${className}`}>{tone.label}</span>;
};

export default ExamStatusTag;
