import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { getUserProfile, updateUserProfile } from "../../../services/users/user";
import { toast } from "react-hot-toast";
import { Check } from "lucide-react";
import { Button } from "../../ui";
import { EXAM_CATEGORIES, EDUCATION_LEVELS, INDIAN_STATES } from "../../../utils/examConstants";

const Profile = () => {
  const [isEditing, setIsEditing] = useState(false);
  const [userData, setUserData] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    interests: [],
    education: "",
    state: "",
    age: "",
    gender: "",
    role: "",
    followedExams: [],
    alertPrefs: { email: true, inApp: true },
  });

  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const node = document.querySelector(hash);
    node?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const response = await getUserProfile();
        if (response.success) {
          setUserData({
            ...response.data,
            interests: response.data.interests || [],
            alertPrefs: response.data.alertPrefs || { email: true, inApp: true },
          });
        } else toast.error("Failed to fetch profile data");
      } catch (error) {
        toast.error(error.response?.data?.message || "Error fetching profile");
      }
    };
    fetchUserData();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setUserData((prev) => ({ ...prev, [name]: value }));
  };

  const handleInterestsChange = (interest) => {
    setUserData((prev) => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter((i) => i !== interest)
        : [...prev.interests, interest],
    }));
  };

  const handleAlertPref = (key) => {
    setUserData((prev) => ({
      ...prev,
      alertPrefs: {
        ...prev.alertPrefs,
        [key]: !prev.alertPrefs?.[key],
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await updateUserProfile({
        name: userData.name,
        phoneNumber: userData.phoneNumber,
        age: userData.age,
        gender: userData.gender,
        state: userData.state,
        education: userData.education,
        interests: userData.interests,
        alertPrefs: userData.alertPrefs,
      });
      if (response.success) {
        toast.success("Profile updated successfully");
        setIsEditing(false);
      } else {
        toast.error("Failed to update profile");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Error updating profile");
    }
  };

  const genderLabel = userData.gender ? userData.gender.charAt(0).toUpperCase() + userData.gender.slice(1) : null;
  const followedCount = userData.followedExams?.length || 0;

  return (
    <div className="dash-page max-w-[880px] space-y-8">
      <header id="settings" className="pb-6 border-b border-rule flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 shrink-0 rounded-full bg-ink text-cotton flex items-center justify-center text-lg font-semibold" aria-hidden>
            {(userData.name || "U").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold text-ink">My profile</h1>
            <p className="text-base text-ink-2 mt-1 truncate">
              {userData.name || "User"}
              {userData.email && <span className="text-muted">, {userData.email}</span>}
            </p>
          </div>
        </div>
        {!isEditing && (
          <Button variant="outline" type="button" onClick={() => setIsEditing(true)}>
            Edit profile
          </Button>
        )}
      </header>

      <section className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4" aria-labelledby="eligibility-heading">
        <div>
          <h2 id="eligibility-heading" className="text-lg font-semibold text-ink">Eligibility profile</h2>
          <p className="text-sm text-ink-2 mt-1 max-w-[56ch]">Education, age, state and exam interests used to match open exams.</p>
        </div>
        <Link to="/assistant" className="btn btn--ink shrink-0">Open eligibility</Link>
      </section>

      {!isEditing ? (
        <>
          <section aria-labelledby="details-heading">
            <h2 id="details-heading" className="text-lg font-semibold text-ink mb-3">Your details</h2>
            <dl className="card overflow-hidden">
              <SummaryRow label="Phone" value={userData.phoneNumber} />
              <SummaryRow label="Age" value={userData.age} />
              <SummaryRow label="Gender" value={genderLabel} />
              <SummaryRow label="State" value={userData.state} />
              <SummaryRow label="Education" value={userData.education} />
              <SummaryRow label="Followed exams" value={`${followedCount} ${followedCount === 1 ? "exam" : "exams"}`} />
              <SummaryRow
                label="Exam streams"
                value={userData.interests?.length ? (
                  <span className="flex flex-wrap gap-1.5">
                    {userData.interests.map((interest) => <span key={interest} className="tag">{interest}</span>)}
                  </span>
                ) : null}
              />
            </dl>
          </section>

          <section aria-labelledby="alerts">
            <h2 id="alerts" className="text-lg font-semibold text-ink mb-3">Notification preferences</h2>
            <dl className="card overflow-hidden">
              <SummaryRow label="Email alerts" value={userData.alertPrefs?.email === false ? "Off" : "On"} />
              <SummaryRow label="In-app alerts" value={userData.alertPrefs?.inApp === false ? "Off" : "On"} />
            </dl>
          </section>
        </>
      ) : (
        <form onSubmit={handleSubmit} className="card p-5 sm:p-6 space-y-8">
          <fieldset>
            <legend className="text-lg font-semibold text-ink mb-4">Your details</legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Name" name="name" value={userData.name} onChange={handleChange} required autoComplete="name" />
              <FormField label="Phone" name="phoneNumber" type="tel" value={userData.phoneNumber} onChange={handleChange} autoComplete="tel" />
              <FormField label="Age" name="age" type="number" value={userData.age} onChange={handleChange} />
              <FormSelect
                label="Gender"
                name="gender"
                value={userData.gender}
                onChange={handleChange}
                options={[{ value: "male", label: "Male" }, { value: "female", label: "Female" }, { value: "other", label: "Other" }]}
              />
              <FormSelect
                label="State"
                name="state"
                value={userData.state}
                onChange={handleChange}
                options={INDIAN_STATES.map((s) => ({ value: s, label: s }))}
              />
              <FormSelect
                label="Education"
                name="education"
                value={userData.education}
                onChange={handleChange}
                options={EDUCATION_LEVELS.filter((level) => level !== "Any").map((g) => ({ value: g, label: g }))}
              />
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-lg font-semibold text-ink">Exam streams</legend>
            <p className="text-sm text-muted mt-1 mb-3">Pick every stream you are preparing for.</p>
            <div className="flex flex-wrap gap-2">
              {EXAM_CATEGORIES.map((interest) => (
                <ToggleChip
                  key={interest}
                  pressed={userData.interests.includes(interest)}
                  onClick={() => handleInterestsChange(interest)}
                >
                  {interest}
                </ToggleChip>
              ))}
            </div>
          </fieldset>

          <fieldset id="alerts">
            <legend className="text-lg font-semibold text-ink mb-3">Alert preferences</legend>
            <div className="flex flex-wrap gap-2">
              <ToggleChip pressed={userData.alertPrefs?.email !== false} onClick={() => handleAlertPref("email")}>
                Email alerts
              </ToggleChip>
              <ToggleChip pressed={userData.alertPrefs?.inApp !== false} onClick={() => handleAlertPref("inApp")}>
                In-app alerts
              </ToggleChip>
            </div>
          </fieldset>

          <div className="flex flex-wrap justify-end gap-3 pt-5 border-t border-rule">
            <Button variant="ghost" type="button" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
            <Button type="submit">Save changes</Button>
          </div>
        </form>
      )}
    </div>
  );
};

const SummaryRow = ({ label, value }) => (
  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] gap-x-4 gap-y-1 px-4 py-3 border-t border-rule first:border-t-0">
    <dt className="text-sm text-muted">{label}</dt>
    <dd className="text-base text-ink">{value || <span className="text-muted">Not added</span>}</dd>
  </div>
);

const ToggleChip = ({ pressed, onClick, children }) => (
  <button
    type="button"
    aria-pressed={pressed}
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-pill border text-sm transition-colors duration-micro ${
      pressed
        ? "bg-ink text-cotton border-ink"
        : "bg-cotton text-ink-2 border-muted hover:bg-paper-2"
    }`}
  >
    {pressed && <Check className="w-3.5 h-3.5" aria-hidden />}
    {children}
  </button>
);

const FormField = ({ label, name, value, onChange, type = "text", required, autoComplete }) => {
  const id = `profile-${name}`;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink mb-1.5">{label}</label>
      <input
        id={id}
        type={type}
        name={name}
        value={value || ""}
        onChange={onChange}
        required={required}
        autoComplete={autoComplete}
        className="field w-full"
      />
    </div>
  );
};

const FormSelect = ({ label, name, value, onChange, options }) => {
  const id = `profile-${name}`;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink mb-1.5">{label}</label>
      <select id={id} name={name} value={value || ""} onChange={onChange} className="field w-full">
        <option value="">Select</option>
        {options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>
    </div>
  );
};

export default Profile;
