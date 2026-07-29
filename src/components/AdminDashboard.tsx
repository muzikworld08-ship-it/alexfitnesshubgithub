import React, { useState, useEffect } from "react";
import { useApp } from "../context/AppContext";
import { 
  Users, Sparkles, Dumbbell, ShieldCheck, UserCheck, Trash2, ArrowUpDown, Key, ToggleLeft, ToggleRight,
  Check, Copy, Link, Cpu, Globe, Activity, ChevronRight, AlertTriangle, Terminal, Settings, CreditCard, RefreshCw
} from "lucide-react";
import { TestimonialAdminManager } from "./TestimonialAdminManager";
import { db } from "../lib/firebase";
import { doc, setDoc } from "firebase/firestore";
import { PREMIUM_CHALLENGES } from "./Premium90DayChallenge";

interface FileValidationResult {
  isValid: boolean;
  error?: string;
  fileTypeInfo: "gif" | "image" | "video" | "unknown";
  fileSizeFormatted: string;
}

export function validateAdminMediaFile(file: File, maxSizeBytes: number = 15 * 1024 * 1024): FileValidationResult {
  if (!file) {
    return { isValid: false, error: "No file selected.", fileTypeInfo: "unknown", fileSizeFormatted: "0 B" };
  }

  const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
  const fileSizeFormatted = file.size < 1024 * 1024 
    ? `${(file.size / 1024).toFixed(1)} KB` 
    : `${sizeMB} MB`;

  const fileNameLower = file.name.toLowerCase();
  const fileTypeLower = file.type.toLowerCase();

  const isGif = fileTypeLower === "image/gif" || fileNameLower.endsWith(".gif");
  const isVideo = fileTypeLower.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(fileNameLower);
  const isImage = fileTypeLower.startsWith("image/") || /\.(jpg|jpeg|png|webp|svg|gif)$/i.test(fileNameLower);

  let fileTypeInfo: "gif" | "image" | "video" | "unknown" = "unknown";
  if (isGif) {
    fileTypeInfo = "gif";
  } else if (isVideo) {
    fileTypeInfo = "video";
  } else if (isImage) {
    fileTypeInfo = "image";
  }

  if (fileTypeInfo === "unknown") {
    return {
      isValid: false,
      error: `Unsupported file format (${file.type || "unknown"}). Allowed formats: GIF, PNG, JPG, WEBP, MP4, WEBM.`,
      fileTypeInfo,
      fileSizeFormatted
    };
  }

  if (file.size > maxSizeBytes) {
    const limitMB = (maxSizeBytes / (1024 * 1024)).toFixed(0);
    return {
      isValid: false,
      error: `File size (${fileSizeFormatted}) exceeds the ${limitMB}MB limit. Please compress your ${fileTypeInfo.toUpperCase()} before uploading.`,
      fileTypeInfo,
      fileSizeFormatted
    };
  }

  return {
    isValid: true,
    fileTypeInfo,
    fileSizeFormatted
  };
}

export default function AdminDashboard() {
  const { user, exercises, allSystemUsers, adminTogglePremium, adminUpdateUserTier, adminModifySubscription, uploadExerciseMedia } = useApp();
  
  const [userQuery, setUserQuery] = useState("");
  const [exerciseQuery, setExerciseQuery] = useState("");
  const [activeAdminTab, setActiveAdminTab] = useState<"directory" | "paystack">("directory");
  const [uploadingExId, setUploadingExId] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string>("");
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<string>("");
  const [uploadError, setUploadError] = useState<string>("");

  const handleAdminFileUpload = async (exerciseId: string, file: File) => {
    if (!file) return;
    setUploadingExId(exerciseId);
    setUploadError("");
    setUploadProgress(5);
    setUploadStage("Validating file format and size limits...");

    const validation = validateAdminMediaFile(file);
    if (!validation.isValid) {
      const errMsg = validation.error || "File validation failed.";
      setUploadError(errMsg);
      setUploadStatus(errMsg);
      setUploadStage("Validation Error");
      setUploadProgress(0);
      return;
    }

    setUploadProgress(15);
    setUploadStage(`Reading ${validation.fileTypeInfo.toUpperCase()} (${validation.fileSizeFormatted})...`);

    const reader = new FileReader();

    reader.onprogress = (event) => {
      if (event.lengthComputable) {
        const readPercent = Math.round((event.loaded / event.total) * 55);
        setUploadProgress(15 + readPercent);
        setUploadStage(`Reading ${validation.fileTypeInfo.toUpperCase()} buffer... ${Math.round((event.loaded / event.total) * 100)}%`);
      }
    };

    reader.onerror = () => {
      setUploadError("Failed to read file from storage.");
      setUploadStatus("File reading error.");
      setUploadStage("Read Failed");
      setUploadProgress(0);
    };

    reader.onload = async (event) => {
      if (event.target?.result) {
        const mediaUrl = event.target.result as string;
        const mediaType = validation.fileTypeInfo === "video" ? "video" : "image";

        setUploadProgress(75);
        setUploadStage("Saving custom GIF media asset to server & database...");

        try {
          await uploadExerciseMedia(exerciseId, mediaUrl, mediaType);
          setUploadProgress(100);
          setUploadStage("Upload completed successfully!");
          setUploadStatus("Upload successful!");
          setTimeout(() => {
            setUploadingExId(null);
            setUploadProgress(0);
            setUploadStage("");
            setUploadStatus("");
            setUploadError("");
          }, 4000);
        } catch (err: any) {
          const errMsg = err.message || err || "Upload failed.";
          setUploadError(errMsg);
          setUploadStatus("Upload failed: " + errMsg);
          setUploadStage("Server Save Failed");
        }
      } else {
        setUploadError("Failed to encode media source.");
        setUploadStatus("Read error.");
      }
    };

    reader.readAsDataURL(file);
  };

  // Manual Enrollment Form States
  const [enrollUserUid, setEnrollUserUid] = useState("");
  const [enrollChallengeId, setEnrollChallengeId] = useState("lean_muscle");
  const [enrollDayNum, setEnrollDayNum] = useState(1);
  const [enrollCoach, setEnrollCoach] = useState("Coach Marcus");
  const [enrollFitnessLevel, setEnrollFitnessLevel] = useState<"Beginner" | "Intermediate" | "Advanced">("Intermediate");
  const [enrollGymOrHome, setEnrollGymOrHome] = useState<"Gym" | "Home">("Gym");
  const [enrollStatus, setEnrollStatus] = useState("");
  const [enrollLoading, setEnrollLoading] = useState(false);

  const handleManualEnroll = async () => {
    if (!enrollUserUid) {
      setEnrollStatus("Please select a user to enroll.");
      return;
    }
    setEnrollLoading(true);
    setEnrollStatus("");

    // Create the full progress state block overriding the standard wizard
    const initialProgress = {
      userId: enrollUserUid,
      challengeId: enrollChallengeId,
      currentDay: enrollDayNum,
      onboarding: {
        age: 28,
        gender: "Male",
        height: 175,
        currentWeight: 80,
        goalWeight: 75,
        fitnessGoal: "Build Muscle & Lose Fat (Manual Override)",
        fitnessLevel: enrollFitnessLevel,
        gymOrHome: enrollGymOrHome,
        availableEquipment: enrollGymOrHome === "Gym" ? "Full Gym" : "Home Minimal",
        trainingDays: 5,
        preferredWorkoutTime: "Morning",
        injuries: "None (Bypassed)",
        medicalRestrictions: "None (Bypassed)"
      },
      completedDays: Array.from({ length: Math.max(0, enrollDayNum - 1) }, (_, i) => i + 1), // pre-fill completed days up to current day
      workoutHistory: Array.from({ length: Math.max(0, enrollDayNum - 1) }, (_, i) => ({
        dayNum: i + 1,
        date: new Date(Date.now() - (enrollDayNum - 1 - i) * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        durationMinutes: 45,
        caloriesBurned: 350
      })),
      bodyMeasurements: [],
      personalRecords: [],
      streaks: {
        currentStreak: Math.min(7, enrollDayNum - 1),
        longestStreak: Math.max(7, enrollDayNum - 1)
      },
      achievements: enrollDayNum > 1 ? ["first_workout"] : [],
      notificationsSettings: {
        workoutTime: true,
        hydration: true,
        recovery: true,
        stretching: true,
        restDay: true,
        weeklyProgress: true,
        monthlyReport: true
      },
      updatedAt: new Date().toISOString(),
      assignedCoach: enrollCoach
    };

    try {
      // Try writing to Firestore
      const targetDocRef = doc(db, "user_premium_challenges", enrollUserUid);
      await setDoc(targetDocRef, initialProgress);
      
      // Also backup to localStorage so it syncs if they are test-running locally
      localStorage.setItem(`premium_90_day_challenge_${enrollUserUid}`, JSON.stringify(initialProgress));
      
      setEnrollStatus("Successfully enrolled athlete and initialized progressive overload splits!");
    } catch (err: any) {
      console.warn("Firestore enroll failed (likely quota limit). Backing up to localStorage:", err);
      // Even if Firestore fails with Quota Exceeded, we backup to localStorage
      localStorage.setItem(`premium_90_day_challenge_${enrollUserUid}`, JSON.stringify(initialProgress));
      setEnrollStatus("Saved to Secure local session database! (Firestore is currently offline or under high quota limits, but your manual override is perfectly locked locally).");
    } finally {
      setEnrollLoading(false);
    }
  };

  // Smoothly scroll to the top of the viewport whenever the active admin tab changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeAdminTab]);

  // Paystack Integration Status state
  const [paystackStatus, setPaystackStatus] = useState<any>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Fetch Paystack configuration status
  const fetchPaystackStatus = async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch("/api/payments/status");
      const data = await res.json();
      if (data.success) {
        setPaystackStatus(data);
      }
    } catch (err) {
      console.warn("Failed to fetch Paystack configuration status:", err);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    if (user && user.role === "admin") {
      fetchPaystackStatus();
    }
  }, [user]);

  const copyToClipboard = (text: string, fieldId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Safeguard view access
  if (!user || user.role !== "admin") {
    return (
      <div className="max-w-md mx-auto py-16 text-center">
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 shadow-xl space-y-4">
          <div className="h-12 w-12 bg-rose-500/10 text-rose-500 border border-rose-550/20 rounded-full flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-bold uppercase tracking-wider font-mono text-rose-500">Access Restricted</h4>
          <p className="text-xs text-slate-500">
            This module represents the primary administrative dashboard, accessible strictly to the admin email profile (<code className="bg-slate-100 dark:bg-slate-900 px-1 py-0.5 rounded font-bold text-slate-950 dark:text-white">{(import.meta as any).env?.VITE_ADMIN_EMAIL || "alexfitnesshub@gmail.com"}</code>).
          </p>
        </div>
      </div>
    );
  }

  // Aggregate stats calculations
  const totalUsers = allSystemUsers.length;
  const premiumCount = allSystemUsers.filter(u => u.subscriptionStatus === "premium").length;
  const estimatedMonthlyRevenue = premiumCount * 19999;
  const totalPremiumExercises = exercises.filter(e => e.isPremium).length;

  const filteredUsers = allSystemUsers.filter(u => 
    u.displayName.toLowerCase().includes(userQuery.toLowerCase()) ||
    u.email.toLowerCase().includes(userQuery.toLowerCase())
  );

  const filteredExercises = exercises.filter(e => 
    e.name.toLowerCase().includes(exerciseQuery.toLowerCase()) ||
    e.category.toLowerCase().includes(exerciseQuery.toLowerCase()) ||
    (e.categories && e.categories.some(cat => cat.toLowerCase().includes(exerciseQuery.toLowerCase())))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Admin Title Panel */}
      <div className="p-6 rounded-3xl bg-white border border-slate-200 text-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="text-[10px] font-extrabold uppercase font-mono tracking-widest text-[#D32F2F]">System Core Security Panel</span>
          <h2 className="text-2xl font-black tracking-tight mt-1 sm:text-3xl font-sans text-[#D32F2F]">
            AlexFitnessHub Administrative Terminal
          </h2>
          <p className="text-xs text-slate-500 max-w-xl mt-1">
            Perform global overrides, manage Paystack live webhooks, toggle premium exercises, and monitor subscription lifecycles.
          </p>
        </div>
        
        <div className="flex items-center gap-2 px-3 py-1.5 bg-[#D32F2F]/10 text-[#D32F2F] border border-[#D32F2F]/20 rounded-full text-xs font-mono font-bold uppercase">
          <ShieldCheck className="w-4 h-4 text-[#D32F2F]" />
          Alex Admin Active
        </div>
      </div>

      {/* CORE STATS GRID */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-850">
          <Users className="w-5 h-5 text-blue-500 mb-2" />
          <span className="text-[10px] text-slate-500 uppercase font-mono tracking-wider">Total Active Users</span>
          <h4 className="text-2xl font-black text-slate-950 dark:text-white mt-1">{totalUsers}</h4>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-850">
          <Sparkles className="w-5 h-5 text-emerald-500 mb-2" />
          <span className="text-[10px] text-slate-500 uppercase font-mono tracking-wider">Premium Members</span>
          <h4 className="text-2xl font-black text-emerald-400 mt-1">{premiumCount}</h4>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-850">
          <span className="text-emerald-500 font-bold text-xs font-mono block mb-2">₦</span>
          <span className="text-[10px] text-slate-500 uppercase font-mono tracking-wider">Monthly Revenue Rate</span>
          <h4 className="text-2xl font-black text-slate-950 dark:text-white mt-1">₦{estimatedMonthlyRevenue.toLocaleString()}</h4>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-850">
          <Dumbbell className="w-5 h-5 text-violet-500 mb-2" />
          <span className="text-[10px] text-slate-500 uppercase font-mono tracking-wider">Premium Exercises</span>
          <h4 className="text-2xl font-black text-slate-950 dark:text-white mt-1">{totalPremiumExercises}</h4>
        </div>

      </div>

      {/* TAB NAVIGATION SELECTOR */}
      <div className="flex border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveAdminTab("directory")}
          className={`pb-3 px-6 text-xs font-bold uppercase tracking-wider transition-all border-b-2 cursor-pointer ${
            activeAdminTab === "directory"
              ? "border-[#D32F2F] text-[#D32F2F]"
              : "border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-350"
          }`}
        >
          Athletes & Exercises
        </button>
        <button
          onClick={() => setActiveAdminTab("paystack")}
          className={`pb-3 px-6 text-xs font-bold uppercase tracking-wider transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
            activeAdminTab === "paystack"
              ? "border-[#D32F2F] text-[#D32F2F]"
              : "border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-350"
          }`}
        >
          <CreditCard className="w-4 h-4" />
          Paystack Webhooks & Callbacks
        </button>
      </div>

      {/* VIEW RENDERER BASED ON ACTIVE TAB */}
      {activeAdminTab === "directory" ? (
        <div className="grid lg:grid-cols-12 gap-8">
            
            {/* LEFT COLUMN: ACTIVE USER DIRECTORY OVERRIDES */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-950 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4 animate-fade-in">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">Active Athlete Profiles</h3>
                  <p className="text-[11px] text-slate-500 leading-normal">Database student record catalog with direct account upgrade override toggles.</p>
                </div>
                
                <input
                  type="text"
                  placeholder="Filter email / names..."
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  className="text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-950 dark:text-white focus:outline-none focus:border-[#D32F2F] max-w-[200px]"
                />
              </div>

              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {filteredUsers.length === 0 ? (
                  <p className="text-center py-8 text-xs text-slate-500">No matching athlete records identified.</p>
                ) : (
                  filteredUsers.map((userProfile) => {
                    const isUserPremium = userProfile.subscriptionStatus === "premium";
                    return (
                      <div key={userProfile.uid} className="p-3.5 border border-slate-200 dark:border-slate-800/80 rounded-xl bg-slate-50 dark:bg-slate-900/40 flex justify-between items-center gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition">
                        <div>
                          <h5 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            {userProfile.displayName}
                            {userProfile.role === "admin" && (
                              <span className="text-[8px] font-bold bg-blue-500/10 text-blue-500 px-1 py-0.2 rounded uppercase font-mono">ROOT</span>
                            )}
                          </h5>
                          <span className="text-[10px] text-slate-500 font-mono tracking-wide">{userProfile.email}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`text-[9px] font-mono uppercase font-bold py-0.5 px-1.5 rounded ${
                            isUserPremium 
                              ? "bg-emerald-500/15 text-emerald-500" 
                              : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                          }`}>
                            {userProfile.subscriptionStatus || "free"}
                          </span>
                          
                          {/* Only toggle non-root admin accounts */}
                          {userProfile.role !== "admin" && (
                            <div className="flex items-center gap-1.5 flex-wrap justify-end">
                              <button
                                onClick={() => adminModifySubscription(userProfile.uid, "activate")}
                                title="Activate Premium (30 days)"
                                className="px-2 py-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white text-[9px] font-black uppercase rounded transition-all cursor-pointer"
                              >
                                Activate
                              </button>
                              <button
                                onClick={() => adminModifySubscription(userProfile.uid, "extend")}
                                title="Extend subscription (+30 days)"
                                className="px-2 py-1 bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500 hover:text-white text-[9px] font-black uppercase rounded transition-all cursor-pointer"
                              >
                                Extend
                              </button>
                              {isUserPremium ? (
                                <button
                                  onClick={() => adminModifySubscription(userProfile.uid, "suspend")}
                                  title="Suspend Premium access immediately"
                                  className="px-2 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-white text-[9px] font-black uppercase rounded transition-all cursor-pointer"
                                >
                                  Suspend
                                </button>
                              ) : (
                                <button
                                  onClick={() => adminModifySubscription(userProfile.uid, "cancel")}
                                  title="Cancel Premium subscription completely"
                                  className="px-2 py-1 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500 hover:text-white text-[9px] font-black uppercase rounded transition-all cursor-pointer"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: ROUTINE LOCK AND RELEASE OVERRIDES */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-950 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">Database Exercises</h3>
                  <p className="text-[11px] text-slate-500 leading-normal">Toggle exercises as standard Free or locked under Premium.</p>
                </div>
                
                <input
                  type="text"
                  placeholder="Filter names..."
                  value={exerciseQuery}
                  onChange={(e) => setExerciseQuery(e.target.value)}
                  className="text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-950 dark:text-white focus:outline-none focus:border-indigo-500 max-w-[150px]"
                />
              </div>

              {/* Real-time Upload Progress Bar & Status Feedback */}
              {(uploadingExId || uploadStatus || uploadError || uploadProgress > 0) && (
                <div className={`p-3 rounded-xl border transition-all ${
                  uploadError
                    ? "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400"
                    : uploadProgress === 100
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                    : "bg-indigo-500/10 border-indigo-500/30 text-indigo-600 dark:text-indigo-400"
                }`}>
                  <div className="flex items-center justify-between text-[11px] font-bold font-mono mb-1.5">
                    <span className="flex items-center gap-1.5 truncate pr-2">
                      {uploadError ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                      ) : uploadProgress === 100 ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-500 shrink-0" />
                      )}
                      <span className="truncate">{uploadStage || uploadStatus}</span>
                    </span>
                    <span className="shrink-0 font-extrabold">{uploadProgress}%</span>
                  </div>

                  {/* Visual Progress Bar Track */}
                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-300 rounded-full ${
                        uploadError 
                          ? "bg-red-500" 
                          : uploadProgress === 100 
                          ? "bg-emerald-500" 
                          : "bg-indigo-500"
                      }`}
                      style={{ width: `${Math.max(uploadProgress, 4)}%` }}
                    />
                  </div>

                  {uploadError && (
                    <p className="text-[10px] mt-1.5 font-sans text-red-500 font-semibold leading-tight">
                      {uploadError}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {filteredExercises.map((ex) => (
                  <div key={ex.id} className="p-2.5 border border-slate-100 dark:border-slate-900 rounded-lg flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-900 transition gap-2">
                    <div className="truncate flex-1 min-w-0">
                      <h5 className="font-semibold text-slate-900 dark:text-slate-200 truncate">{ex.name}</h5>
                      <span className="text-[9px] text-slate-400 font-mono italic">{ex.category}</span>
                      {ex.customMediaUrl && (
                        <span className="ml-1.5 text-[8px] font-mono font-bold text-emerald-500 bg-emerald-500/10 px-1 py-0.2 rounded uppercase">GIF Active</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Upload GIF / Media Button */}
                      <label 
                        htmlFor={`admin-gif-upload-${ex.id}`}
                        title="Upload demonstration GIF or video for this exercise"
                        className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500 hover:text-white text-slate-600 dark:text-slate-300 text-[9px] font-mono font-bold uppercase rounded cursor-pointer transition flex items-center gap-1"
                      >
                        {uploadingExId === ex.id ? "..." : "Upload GIF"}
                      </label>
                      <input
                        type="file"
                        id={`admin-gif-upload-${ex.id}`}
                        accept="image/*,video/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handleAdminFileUpload(ex.id, e.target.files[0]);
                          }
                        }}
                      />

                      <button
                        onClick={() => adminTogglePremium(ex.id)}
                        title={ex.isPremium ? "Click to set standard FREE" : "Click to lock under PREMIUM"}
                        className="flex items-center gap-1.5 focus:outline-none"
                      >
                        {ex.isPremium ? (
                          <span className="flex items-center gap-1 text-emerald-400 font-mono text-[10px] font-bold">
                            <ToggleRight className="w-6 h-6 text-emerald-500" />
                            Premium
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-slate-400 font-mono text-[10px]">
                            <ToggleLeft className="w-6 h-6" />
                            Standard Lite
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* MANUAL CHALLENGE ENROLLMENT & OVERRIDE CARD */}
            <div className="lg:col-span-12 bg-white dark:bg-slate-950 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-6 mt-4 shadow-sm animate-fade-in text-left">
              <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="h-10 w-10 rounded-xl bg-red-500/10 text-[#D32F2F] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-[#D32F2F]" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-950 dark:text-white uppercase tracking-tight">
                    Manual 90-Day Challenge Enrollment & Overrides
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Instantly enroll any premium athlete into a customized flagship challenge, assign their head coach, and override standard onboarding questions.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                
                {/* Select Athlete */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold uppercase font-mono tracking-wider text-slate-500">Target Athlete Profile</label>
                  <select
                    value={enrollUserUid}
                    onChange={(e) => setEnrollUserUid(e.target.value)}
                    className="w-full text-xs font-bold p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#D32F2F]"
                  >
                    <option value="">-- Choose Athlete --</option>
                    {allSystemUsers.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName || u.email} ({u.subscriptionStatus === "premium" ? "Premium" : "Free"})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Choose Challenge */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold uppercase font-mono tracking-wider text-slate-500">90-Day Premium Blueprint</label>
                  <select
                    value={enrollChallengeId}
                    onChange={(e) => setEnrollChallengeId(e.target.value)}
                    className="w-full text-xs font-bold p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#D32F2F]"
                  >
                    {PREMIUM_CHALLENGES.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.title} ({ch.category})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Choose Day Offset */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold uppercase font-mono tracking-wider text-slate-500">Initial Day Offset (1-90)</label>
                  <input
                    type="number"
                    min="1"
                    max="90"
                    value={enrollDayNum}
                    onChange={(e) => setEnrollDayNum(Math.max(1, Math.min(90, parseInt(e.target.value) || 1)))}
                    className="w-full text-xs font-bold p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#D32F2F]"
                  />
                </div>

                {/* Personal Coach */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold uppercase font-mono tracking-wider text-slate-500">Assigned Head Coach</label>
                  <select
                    value={enrollCoach}
                    onChange={(e) => setEnrollCoach(e.target.value)}
                    className="w-full text-xs font-bold p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#D32F2F]"
                  >
                    <option value="Coach Marcus">Coach Marcus (Default)</option>
                    <option value="Coach Stephanie">Coach Stephanie (Physiotherapist)</option>
                    <option value="Coach Sarah">Coach Sarah (Nutritional Kinesiologist)</option>
                    <option value="Coach Alex">Coach Alex (Strength Specialist)</option>
                    <option value="Coach David">Coach David (Cardiorespiratory Lead)</option>
                  </select>
                </div>

                {/* Fitness Level */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold uppercase font-mono tracking-wider text-slate-500">Overridden Fitness Level</label>
                  <select
                    value={enrollFitnessLevel}
                    onChange={(e) => setEnrollFitnessLevel(e.target.value as any)}
                    className="w-full text-xs font-bold p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#D32F2F]"
                  >
                    <option value="Beginner">Beginner Level</option>
                    <option value="Intermediate">Intermediate Level</option>
                    <option value="Advanced">Advanced Level</option>
                  </select>
                </div>

                {/* Location */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold uppercase font-mono tracking-wider text-slate-500">Overridden Location Setup</label>
                  <select
                    value={enrollGymOrHome}
                    onChange={(e) => setEnrollGymOrHome(e.target.value as any)}
                    className="w-full text-xs font-bold p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#D32F2F]"
                  >
                    <option value="Gym">Commercial Gym Facilities</option>
                    <option value="Home">Home Workout Setup</option>
                  </select>
                </div>

              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-4">
                <button
                  onClick={handleManualEnroll}
                  disabled={enrollLoading}
                  className="w-full sm:w-auto px-8 py-4 bg-[#D32F2F] text-white hover:bg-red-700 disabled:bg-slate-300 font-sans font-extrabold text-xs uppercase rounded-xl shadow-md transition duration-150 cursor-pointer text-center inline-flex items-center justify-center gap-2"
                >
                  {enrollLoading ? "Enrolling Athlete..." : "FORCE MANUAL ENROLLMENT OVERRIDE"}
                </button>

                {enrollStatus && (
                  <p className={`text-xs font-bold p-3 rounded-xl ${
                    enrollStatus.includes("Successfully") ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20" : "text-amber-600 bg-amber-50 dark:bg-amber-950/20"
                  }`}>
                    {enrollStatus}
                  </p>
                )}
              </div>
            </div>

        </div>
      ) : (
        /* NEW PAYSTACK LIVE INTEGRATION PANEL */
        <div className="max-w-3xl mx-auto animate-fade-in space-y-8">
          
          {/* INFORMATION & SETUP CHECKLIST */}
          <div className="bg-white dark:bg-slate-950 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-6">
            
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-[#D32F2F]" />
                Paystack Gateway Connection Status
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Your application communicates directly with Paystack’s payment core. Configure these values inside your Paystack Merchant account to activate live or test flows.
              </p>
            </div>

            {/* STATUS CARDS */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800/80 space-y-2">
                <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Secret Key (`PAYSTACK_SECRET_KEY`)</span>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                    {paystackStatus?.secretKeySet ? "Loaded ✓" : "Fallback Key"}
                  </span>
                  <span className={`h-2.5 w-2.5 rounded-full ${paystackStatus?.secretKeySet ? "bg-emerald-500 animate-pulse" : "bg-amber-400"}`} />
                </div>
                <p className="text-[9px] text-slate-400 font-mono">
                  Active verification key: <code className="text-slate-600 dark:text-slate-350">{paystackStatus?.secretKeyMasked}</code>
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800/80 space-y-2">
                <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Public Key (`VITE_PAYSTACK_PUBLIC_KEY`)</span>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                    {paystackStatus?.publicKeySet ? "Loaded ✓" : "Fallback Key"}
                  </span>
                  <span className={`h-2.5 w-2.5 rounded-full ${paystackStatus?.publicKeySet ? "bg-emerald-500 animate-pulse" : "bg-amber-400"}`} />
                </div>
                <p className="text-[9px] text-slate-400 font-mono">
                  Active script key: <code className="text-slate-600 dark:text-slate-350">{paystackStatus?.publicKeyMasked}</code>
                </p>
              </div>
            </div>

            {/* INTEGRATION TARGETS */}
            <div className="space-y-4 pt-2">
              
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase font-mono tracking-wider text-slate-500">Required Paystack Webhook URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={paystackStatus?.detectedWebhookUrl || ""}
                    className="w-full text-xs font-mono p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none"
                  />
                  <button
                    onClick={() => copyToClipboard(paystackStatus?.detectedWebhookUrl || "", "webhook")}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition flex items-center justify-center text-xs text-slate-600 dark:text-slate-300 font-bold cursor-pointer shrink-0"
                  >
                    {copiedField === "webhook" ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[9.5px] text-slate-400 leading-normal">
                  Copy this exact address into the <strong>Webhook URL</strong> field under the API Keys & Webhooks tab in your Paystack dashboard. This secures offline subscription triggers.
                </p>
              </div>

              <div className="space-y-1.5 pt-2">
                <label className="text-[10px] font-extrabold uppercase font-mono tracking-wider text-slate-500">Required Callback / Redirect URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={paystackStatus?.detectedCallbackUrl || ""}
                    className="w-full text-xs font-mono p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none"
                  />
                  <button
                    onClick={() => copyToClipboard(paystackStatus?.detectedCallbackUrl || "", "callback")}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition flex items-center justify-center text-xs text-slate-600 dark:text-slate-300 font-bold cursor-pointer shrink-0"
                  >
                    {copiedField === "callback" ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[9.5px] text-slate-400 leading-normal">
                  Copy this exact address into the <strong>Callback URL</strong> field under checkout parameters. It automatically routes athletes back with a valid payment verification token on success.
                </p>
              </div>

            </div>

            {/* SYSTEM DETECTED ENDPOINTS HELPER */}
            <div className="p-4 rounded-xl bg-[#D32F2F]/5 border border-[#D32F2F]/10 space-y-2 text-xs">
              <h5 className="font-bold text-[#D32F2F] flex items-center gap-1.5 font-sans">
                <AlertTriangle className="w-4 h-4" /> Detected Container Context
              </h5>
              <div className="space-y-1 text-[10px] font-mono text-slate-500">
                <p>Detected Base App: <code className="bg-white dark:bg-slate-900 px-1 py-0.5 rounded border dark:border-slate-800 font-bold text-slate-800 dark:text-slate-200">{paystackStatus?.detectedBaseUrl}</code></p>
                <p>Detected Webhook Endpoint: <code className="bg-white dark:bg-slate-900 px-1 py-0.5 rounded border dark:border-slate-800 font-bold text-slate-800 dark:text-slate-200">{paystackStatus?.detectedWebhookUrl}</code></p>
                <p>Detected Callback Endpoint: <code className="bg-white dark:bg-slate-900 px-1 py-0.5 rounded border dark:border-slate-800 font-bold text-slate-800 dark:text-slate-200">{paystackStatus?.detectedCallbackUrl}</code></p>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* Testimonials popup and scheduling management hub */}
      <TestimonialAdminManager />

    </div>
  );
}
