import React, { useState, useEffect } from "react";
import { useApp } from "../context/AppContext";
import { Menu, X, Shield, Lock, Award, ChevronDown, Calendar, Flame } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import Logo from "./Logo";

interface NavbarProps {
  currentView: string;
  setView: (view: string) => void;
  onOpenAuth: () => void;
}

export default function Navbar({ currentView, setView, onOpenAuth }: NavbarProps) {
  const { user, logout, loginWithGoogle } = useApp();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const handleCustomNav = (targetView: string, subview?: string, elementId?: string) => {
    setIsMenuOpen(false);
    setIsDropdownOpen(false);
    
    // Check if view is restricted (requires login)
    const loginRequiredViews = ["daily-plan", "nutrition", "coach", "workout-generator", "library", "community", "dashboard", "weekly-reports", "daily-habit-tracker", "daily-calibration-desk", "handbook", "weight-trajectory", "workout-videos", "saved-exercises", "challenges", "belly-fat-shred"];
    if (loginRequiredViews.includes(targetView) && !user) {
      onOpenAuth();
      return;
    }
    
    // If the user is on the free plan, block premium workouts and redirect to pricing section on Home
    if (user && user.subscriptionStatus !== "premium" && user.role !== "admin") {
      const standalonePremiumViews = ["library", "workout-generator", "workout-videos", "saved-exercises", "coach", "nutrition", "daily-plan", "challenges", "community", "weekly-reports", "daily-habit-tracker", "daily-calibration-desk", "handbook", "weight-trajectory", "dashboard"];
      if (standalonePremiumViews.includes(targetView)) {
        setView("home");
        setTimeout(() => {
          const el = document.getElementById("pricing");
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }, 150);
        return;
      }
    }

    setView(targetView);

    if (elementId) {
      setTimeout(() => {
        const el = document.getElementById(elementId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 250);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleFreeInteractiveNav = (tabId: "trajectory" | "community" | "calibration" | "habits") => {
    setIsMenuOpen(false);
    setIsDropdownOpen(false);
    setView("home");
    
    if (typeof window !== "undefined") {
      (window as any).__activeDemoTab = tabId;
      window.dispatchEvent(new CustomEvent("set-demo-tab", { detail: tabId }));
    }

    setTimeout(() => {
      const el = document.getElementById("public-live-desk");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 180);
  };

  const menuItems = [
    { id: "home", label: "HOME", action: () => handleCustomNav("home") },
    { id: "lifestyle-academy", label: "PROGRAMS", action: () => handleCustomNav("lifestyle-academy") },
    { id: "library", label: "WORKOUTS", action: () => handleCustomNav("library") },
    { id: "workout-videos", label: "EXERCISES", action: () => handleCustomNav("workout-videos") },
    { id: "nutrition", label: "NUTRITION", action: () => handleCustomNav("nutrition") },
    { id: "calculators", label: "CALCULATORS", action: () => { if (user) { handleCustomNav("daily-calibration-desk"); } else { handleFreeInteractiveNav("calibration"); } } },
    { id: "coach", label: "AI COACH", action: () => handleCustomNav("coach") },
    { id: "community", label: "COMMUNITY", action: () => { if (user) { handleCustomNav("community"); } else { handleFreeInteractiveNav("community"); } } },
    {
      id: "premium-zone",
      label: "PREMIUM HUB",
      isDropdown: true,
      subItems: [
        { id: "daily-plan", label: "My Daily Plan", desc: "Tailored training & meal schedule", icon: Calendar },
        { id: "challenges", label: "Monthly Challenges", desc: "90-day physical competitions", icon: Award },
        { id: "belly-fat-shred", label: "Belly Fat Shred", desc: "Accelerated direct core fat loss", icon: Flame },
        { id: "dashboard", label: "Athlete Dashboard", desc: "Track progress, reports & stats", icon: Shield }
      ]
    },
    { id: "pricing", label: "PRICING", action: () => { setView("home"); setTimeout(() => { document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth", block: "start" }); }, 200); } }
  ];

  return (
    <>
      {/* Unified Sticky Top Horizontal Navigation Header across all screen sizes */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-white border-b border-[#E8E8E8] h-20 shadow-sm flex items-center">
        <div className="max-w-[1400px] mx-auto w-full px-3 sm:px-6 flex items-center justify-between h-full gap-2 sm:gap-4 overflow-hidden">
          
          {/* Logo Left */}
          <div className="flex items-center shrink-0">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                handleCustomNav("home");
              }}
              className="flex items-center select-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#E53935] rounded-lg"
              aria-label="AlexFitnessHub Home View"
            >
              <Logo size="sm" showText={true} showSubtext={false} hideTextOnMobile={false} />
            </a>
          </div>

          {/* Unified Horizontal Navigation Menu */}
          <nav className="flex items-center gap-2 sm:gap-4 lg:gap-6 overflow-x-auto whitespace-nowrap scrollbar-none py-1" aria-label="Main Navigation Menu">
            {menuItems.map((item) => {
              if (item.isDropdown) {
                const isActive = ["daily-plan", "challenges", "belly-fat-shred", "dashboard"].includes(currentView);
                return (
                  <div
                    key={item.id}
                    className="relative shrink-0"
                    onMouseEnter={() => setIsDropdownOpen(true)}
                    onMouseLeave={() => setIsDropdownOpen(false)}
                  >
                    <button
                      type="button"
                      onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                      className={`text-xs sm:text-sm font-bold uppercase tracking-wider transition-all duration-250 cursor-pointer border-b-2 py-1 flex items-center gap-1 ${
                        isActive 
                          ? "text-[#E53935] border-[#E53935]" 
                          : "text-[#2B2B2B] border-transparent hover:text-[#E53935]"
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronDown className={`w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform duration-200 ${isDropdownOpen ? "rotate-180 text-[#E53935]" : "text-[#707070]"}`} />
                    </button>

                    <AnimatePresence>
                      {isDropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          transition={{ duration: 0.15 }}
                          className="absolute right-0 sm:left-1/2 sm:-translate-x-1/2 top-full mt-2 w-64 sm:w-72 bg-white border border-[#E8E8E8] rounded-2xl shadow-xl py-3 z-50 text-left"
                        >
                          {item.subItems?.map((subItem) => {
                            const SubIcon = subItem.icon;
                            const isSubActive = currentView === subItem.id;
                            return (
                              <button
                                key={subItem.id}
                                onClick={() => {
                                  setIsDropdownOpen(false);
                                  handleCustomNav(subItem.id);
                                }}
                                className={`w-full flex items-start gap-3.5 px-4 sm:px-5 py-3 transition-all text-left border-0 cursor-pointer ${
                                  isSubActive 
                                    ? "bg-red-50/60 text-[#E53935]" 
                                    : "text-[#2B2B2B] hover:bg-[#FAFAFA]"
                                }`}
                              >
                                <SubIcon className={`w-4 h-4 sm:w-5 sm:h-5 mt-0.5 shrink-0 ${isSubActive ? "text-[#E53935]" : "text-[#707070]"}`} />
                                <div className="flex flex-col min-w-0">
                                  <span className="text-[12px] sm:text-[13px] font-bold uppercase tracking-wide leading-tight">
                                    {subItem.label}
                                  </span>
                                  <span className="text-[10px] sm:text-[11px] text-[#707070] mt-0.5 font-medium truncate">
                                    {subItem.desc}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              }

              // Highlight active menu item based on current view match
              const isActive = 
                currentView === item.id || 
                (item.id === "pricing" && currentView === "home" && window.location.hash === "#pricing");
                
              return (
                <button
                  key={item.id}
                  onClick={item.action}
                  className={`text-xs sm:text-sm font-bold uppercase tracking-wider transition-all duration-250 cursor-pointer border-b-2 py-1 shrink-0 ${
                    isActive 
                      ? "text-[#E53935] border-[#E53935]" 
                      : "text-[#2B2B2B] border-transparent hover:text-[#E53935]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            {/* Authentication Button */}
            {!user ? (
              <button
                onClick={onOpenAuth}
                className="shrink-0 ml-1 bg-[#E53935] hover:bg-[#C62828] text-white text-[11px] sm:text-[13px] font-bold uppercase tracking-wider px-3 sm:px-5 py-1.5 sm:py-2.5 rounded-[10px] transition-all duration-250 cursor-pointer flex items-center gap-1.5"
              >
                <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                Login
              </button>
            ) : (
              <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-1">
                {user.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName} className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover border border-[#E8E8E8]" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#E53935] flex items-center justify-center text-white font-black text-xs uppercase">
                    {user.displayName ? user.displayName[0] : (user.email ? user.email[0] : "A")}
                  </div>
                )}
                <button
                  onClick={() => {
                    logout();
                    setView("home");
                  }}
                  className="border border-[#E8E8E8] hover:border-[#E53935] text-[#707070] hover:text-[#E53935] text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-[8px] transition-all duration-250 cursor-pointer whitespace-nowrap"
                >
                  Sign Out
                </button>
              </div>
            )}
          </nav>

        </div>
      </header>
    </>
  );
}
