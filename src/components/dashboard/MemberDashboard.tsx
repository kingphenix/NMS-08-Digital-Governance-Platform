'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import mainLogo from '@/assets/nms-new-logo.webp';
import militaryManSvg from '@/assets/military-man.svg';
import cardSvg from '@/assets/card.svg';
import dogTagsSvg from '@/assets/Dog-tags.svg';
import rankSvg from '@/assets/rank.svg';
import speakerSvg from '@/assets/speaker.svg';
import tankSvg from '@/assets/tank.svg';
import medalSvg from '@/assets/medal.svg';
import {
  COMPANIES_LIST,
  NEWS_LIST,
  DOCUMENTS_LIST,
  NOTIFICATIONS_LIST,
} from '@/lib/mock-data';
import type { WelfareClaim } from '@/lib/mock-data';
import { upcomingWeddings, formatWeddingDate } from '@/lib/weddings';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { normalizeCompanyId, getRegisteredCountsFromStorage } from '@/lib/company-utils';
import { calculateChapterCounts, normalizeChapterId } from '@/lib/chapters';
import {
  ShieldCheck,
  Award,
  Users,
  Building,
  Calendar,
  Bell,
  FileText,
  Heart,
  CheckCircle2,
  Download,
  PlusCircle,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Search,
  AlertCircle,
  User,
  MapPin,
  Mail,
  Phone,
  Briefcase,
  GraduationCap,
  Activity,
  Shield,
  Clock,
  Printer,
  RefreshCw,
  Megaphone,
  X,
  AlertTriangle,
  Camera,
  Trash2,
  Upload,
  Globe,
  Edit2,
  CreditCard,
  Gift,
  Loader2,
} from 'lucide-react';
import {
  PAYSTACK_PUBLIC_KEY,
  PAYSTACK_SPLIT_CODE,
  buildPaymentReference,
  formatNaira,
  isPaystackConfigured,
  loadPaystackScript,
} from '@/lib/paystack';
import type { PaymentPurpose, PaymentAction } from '@/lib/paystack';
import {
  ANNUAL_ARREARS_CAP_NGN,
  ANNUAL_DISCOUNT_NGN,
  MONTHLY_DUES_NGN,
  accruedArrearsNgn,
} from '@/lib/dues-utils';
import type { DuesScope } from '@/lib/dues-utils';

export interface ChapterInfo {
  id: string;
  name: string;
  shortName: string;
  location: string;
  region: string;
  chairman: string;
  meetingSchedule: string;
  secretariat: string;
  activeMembers: number;
}

export const CHAPTERS_LIST: ChapterInfo[] = [
  {
    id: 'abuja',
    name: 'Abuja Executive Chapter',
    shortName: 'Abuja Chapter',
    location: 'Abuja, Federal Capital Territory',
    region: 'North-Central & FCT',
    chairman: 'Ex-Boy Barr. Obinna Eze',
    meetingSchedule: '3rd Sunday of Every Month (5:00 PM)',
    secretariat: 'Suite 402, NMS 08 National Liaison Office, Central Business District, Abuja',
    activeMembers: 114,
  },
  {
    id: 'lagos',
    name: 'Lagos Metropolitan Chapter',
    shortName: 'Lagos Chapter',
    location: 'Ikeja / Victoria Island, Lagos',
    region: 'South-West',
    chairman: 'Ex-Boy Engr. Femi Adeleke',
    meetingSchedule: '2nd Sunday of Every Month (4:00 PM)',
    secretariat: 'Plot 18, Commercial Avenue, Ikeja GRA, Lagos',
    activeMembers: 98,
  },
  {
    id: 'rivers',
    name: 'Rivers & Niger Delta Chapter',
    shortName: 'Port Harcourt Chapter',
    location: 'Port Harcourt, Rivers State',
    region: 'South-South',
    chairman: 'Ex-Boy Dr. Tamuno Briggs',
    meetingSchedule: 'Last Sunday of Every Month (5:00 PM)',
    secretariat: '12 Tombia Street, GRA Phase 2, Port Harcourt',
    activeMembers: 52,
  },
  {
    id: 'kaduna',
    name: 'Kaduna Regional Chapter',
    shortName: 'Kaduna Chapter',
    location: 'Kaduna Central, Kaduna State',
    region: 'North-West',
    chairman: 'Ex-Boy Capt. Aliyu Mohammed',
    meetingSchedule: '1st Saturday of Every Month (11:00 AM)',
    secretariat: 'Old NDA Road, Ungwan Rimi, Kaduna',
    activeMembers: 64,
  },
  {
    id: 'plateau',
    name: 'Plateau / Jos Chapter',
    shortName: 'Jos Chapter',
    location: 'Jos, Plateau State',
    region: 'North-Central',
    chairman: 'Ex-Boy Pam Dung',
    meetingSchedule: '2nd Saturday of Every Month (3:00 PM)',
    secretariat: 'Rayfield Club House, Jos',
    activeMembers: 45,
  },
  {
    id: 'enugu',
    name: 'Enugu & Eastern Chapter',
    shortName: 'Enugu Chapter',
    location: 'Enugu, Enugu State',
    region: 'South-East',
    chairman: 'Ex-Boy Chinedu Okafor',
    meetingSchedule: '3rd Sunday of Every Month (4:30 PM)',
    secretariat: 'Independence Layout, Enugu',
    activeMembers: 39,
  },
  {
    id: 'ibadan',
    name: 'Ibadan & Western Chapter',
    shortName: 'Ibadan Chapter',
    location: 'Ibadan, Oyo State',
    region: 'South-West',
    chairman: 'Ex-Boy Dr. Kehinde Ojo',
    meetingSchedule: 'Last Sunday of Every Month (4:00 PM)',
    secretariat: 'Bodija Estate, Ibadan',
    activeMembers: 33,
  },
  {
    id: 'kano',
    name: 'Kano & Northern Chapter',
    shortName: 'Kano Chapter',
    location: 'Kano, Kano State',
    region: 'North-West',
    chairman: 'Ex-Boy Aminu Sanusi',
    meetingSchedule: '1st Sunday of Every Month (3:00 PM)',
    secretariat: 'Bompai Industrial Area, Kano',
    activeMembers: 28,
  },
  {
    id: 'diaspora',
    name: 'Diaspora Chapter (International)',
    shortName: 'Diaspora Chapter',
    location: 'Global (UK, USA, Canada, Europe)',
    region: 'International Diaspora',
    chairman: 'Ex-Boy Dr. Kunle Adeyemi',
    meetingSchedule: 'Monthly Virtual Townhall via Zoom',
    secretariat: 'Global Diaspora Coordination Bureau, London & Washington',
    activeMembers: 58,
  },
  {
    id: 'national',
    name: 'National Secretariat Chapter',
    shortName: 'National Roster',
    location: 'National Assembly of Ex-Boys',
    region: 'Federation of Nigeria',
    chairman: 'Set Executive Council',
    meetingSchedule: 'Quarterly General Assembly',
    secretariat: 'National Headquarters, Abuja',
    activeMembers: 533,
  },
];

export function getChapterForMember(homeCell?: string, stateOfResidence?: string, address?: string): ChapterInfo {
  const cid = normalizeChapterId(homeCell, stateOfResidence, address);
  const found = CHAPTERS_LIST.find((c) => c.id === cid);
  if (found) return found;

  const directMatch = CHAPTERS_LIST.find(
    (c) => homeCell && (c.name.toLowerCase().includes(homeCell.toLowerCase()) || homeCell.toLowerCase().includes(c.id))
  );
  if (directMatch) return directMatch;

  return CHAPTERS_LIST[0];
}

export function MemberDashboard() {
  const [activeTab, setActiveTab] = useState<'all' | 'profile' | 'dues' | 'welfare' | 'docs'>('all');
  const [upcomingEvents, setUpcomingEvents] = useState(() => upcomingWeddings());

  // Recompute on the client so past events drop off on the reader's own day.
  useEffect(() => {
    setUpcomingEvents(upcomingWeddings());
  }, []);
  const [notifications, setNotifications] = useState(NOTIFICATIONS_LIST);
  const [welfareClaims, setWelfareClaims] = useState<WelfareClaim[]>([]);
  const [showWelfareModal, setShowWelfareModal] = useState(false);
  const [showReceiptToast, setShowReceiptToast] = useState(false);
  const [showPhotoToast, setShowPhotoToast] = useState(false);
  const [photoToastMessage, setPhotoToastMessage] = useState('Passport photo updated successfully!');
  const [showChapterModal, setShowChapterModal] = useState(false);
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [editProfileSaving, setEditProfileSaving] = useState(false);

  // Seeking Employment state
  const [showEmploymentModal, setShowEmploymentModal] = useState(false);
  const [employmentForm, setEmploymentForm] = useState({
    industry: '',
    skills: '',
    jobInterest: '',
    preferredLocation: '',
  });
  const [employmentSubmitting, setEmploymentSubmitting] = useState(false);
  const [employmentResult, setEmploymentResult] = useState<{ tone: 'ok' | 'err'; message: string } | null>(null);
  // Dues & Paystack payment state
  const [showDuesModal, setShowDuesModal] = useState(false);
  const [showGoodwillModal, setShowGoodwillModal] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState<PaymentAction | null>(null);
  const [paymentResult, setPaymentResult] = useState<{
    scope: PaymentAction;
    status: 'success' | 'error';
    message: string;
  } | null>(null);
  const [goodwillAmount, setGoodwillAmount] = useState('');
  const [duesStatus, setDuesStatus] = useState({
    duesPaid: false,
    duesPaidAmount: 0,
    // Populated on client mount / API fetch to avoid SSR timezone hydration mismatch.
    duesOutstanding: 0,
    goodwillTotal: 0,
  });
  const [profileEditForm, setProfileEditForm] = useState({
    fullName: '',
    company: '',
    homeCell: '',
    phone: '',
    rankAppointment: '',
    setAppointment: '',
    dob: '',
    stateOfOrigin: '',
    stateOfResidence: '',
    address: '',
    maritalStatus: 'Single',
    occupation: '',
    industry: '',
    business: '',
    skills: '',
    professionalQualifications: '',
    bloodGroup: '',
    genotype: '',
    nextOfKin: '',
    relationship: '',
    nextOfKinPhone: '',
  });
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [adminBroadcasts, setAdminBroadcasts] = useState<any[]>([]);
  const [dismissedBroadcasts, setDismissedBroadcasts] = useState<string[]>([]);
  const [profileReminderDismissed, setProfileReminderDismissed] = useState(false);
  const [welfareForm, setWelfareForm] = useState({ type: 'Medical', amount: '', description: '' });
  const [treasuryMetrics, setTreasuryMetrics] = useState({
    totalDuesCollected: 0,
    complianceRate: 0,
    targetDues: 0,
  });
  const [companyCounts, setCompanyCounts] = useState<Record<string, number>>({
    alpha: 0,
    bravo: 0,
    charlie: 0,
    delta: 0,
    echo: 0,
    foxtrot: 0,
    golf: 0,
  });

  useEffect(() => {
    setCompanyCounts(getRegisteredCountsFromStorage());
    setDuesStatus((prev) => ({
      ...prev,
      duesOutstanding: prev.duesPaid ? 0 : accruedArrearsNgn(),
    }));
  }, []);
  const [companyCompliance, setCompanyCompliance] = useState<Record<string, number>>({});
  // Dynamic user profile state (hydrated from session, localStorage and Supabase)
  const [profile, setProfile] = useState({
    id: '',
    name: 'Ex-Boy Member',
    nmsNo: 'NMS/08/----',
    squad: '',
    company: 'Unassigned',
    homeCell: '',
    phone: '',
    email: '',
    dob: '',
    stateOfOrigin: '',
    stateOfResidence: '',
    address: '',
    maritalStatus: 'Single',
    rankAppointment: 'Ex-Boy',
    setAppointment: 'Member',
    occupation: '',
    industry: '',
    business: '',
    skills: '',
    professionalQualifications: '',
    bloodGroup: 'O+',
    genotype: 'AA',
    nextOfKin: '',
    relationship: '',
    nextOfKinPhone: '',
    membershipStatus: 'Active' as const,
    avatarUrl: '',
    isLiveProfile: false,
    registeredAt: '',
  });
  const [serverMembers, setServerMembers] = useState<any[]>([]);
  const [chapterCounts, setChapterCounts] = useState<Record<string, number>>(() => calculateChapterCounts([]));

  useEffect(() => {
    const updateCounts = () => {
      setChapterCounts(calculateChapterCounts(serverMembers, profile));
    };

    updateCounts();

    const handleUpdate = () => updateCounts();
    window.addEventListener('nms08-members-updated', handleUpdate);
    window.addEventListener('nms08-company-updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('nms08-members-updated', handleUpdate);
      window.removeEventListener('nms08-company-updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [profile, serverMembers]);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [isAuthed, setIsAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    async function loadProfile() {
      let savedData: any = null;
      try {
        const stored =
          sessionStorage.getItem('nms08_current_profile') ||
          localStorage.getItem('nms08_current_profile');
        if (stored) {
          savedData = JSON.parse(stored);
        }
      } catch (err) {
        console.error('Failed to parse session profile', err);
      }

      const authed =
        typeof window !== 'undefined' &&
        (sessionStorage.getItem('nms08_member_authed') === 'true' ||
          localStorage.getItem('nms08_member_authed') === 'true');
      if (!savedData && !authed) {
        setIsAuthed(false);
        return;
      }
      setIsAuthed(true);

      const nmsQuery = savedData?.nms_number || savedData?.nmsNo;
      const cachedAvatar =
        (nmsQuery && localStorage.getItem(`nms08_avatar_${nmsQuery}`)) ||
        localStorage.getItem('nms08_active_avatar') ||
        savedData?.avatarUrl ||
        savedData?.avatar_url ||
        '';

      if (!nmsQuery) {
        if (savedData) {
          const defaultChapter = getChapterForMember(savedData.home_cell || savedData.homeCell, savedData.state_of_residence || savedData.stateOfResidence);
          setProfile((prev) => {
            const effectiveCompany = savedData.company || prev.company;
            return {
              ...prev,
              ...savedData,
              company: effectiveCompany,
              squad: savedData.squad || (effectiveCompany ? effectiveCompany.replace(/\s*Company\s*/i, '').trim() : prev.squad),
              homeCell: savedData.home_cell || savedData.homeCell || defaultChapter.name,
              avatarUrl: cachedAvatar || savedData.avatarUrl || savedData.avatar_url || prev.avatarUrl,
              isLiveProfile: true,
            };
          });
        }
        return;
      }

      try {
        setLoadingProfile(true);
        const url = `/api/profile?nms=${encodeURIComponent(nmsQuery)}`;
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json.ok && json.profile) {
            const dbP = json.profile;
            const computedChapter = getChapterForMember(
              dbP.home_cell || savedData?.home_cell || savedData?.homeCell,
              dbP.state_of_residence || savedData?.state_of_residence || savedData?.stateOfResidence
            );

            // Keep browser storage in sync with authoritative database profile
            try {
              const syncedStorage = {
                ...(savedData || {}),
                ...dbP,
                name: dbP.full_name || savedData?.full_name || savedData?.name || '',
                nmsNo: dbP.nms_number || savedData?.nms_number || savedData?.nmsNo || '',
                homeCell: dbP.home_cell || savedData?.home_cell || savedData?.homeCell || computedChapter.name,
                avatarUrl: cachedAvatar || dbP.avatar_url || savedData?.avatar_url || savedData?.avatarUrl || '',
              };
              sessionStorage.setItem('nms08_current_profile', JSON.stringify(syncedStorage));
              localStorage.setItem('nms08_current_profile', JSON.stringify(syncedStorage));
            } catch { }

            setProfile((prev) => {
              const effectiveCompany = dbP.company || savedData?.company || prev.company;
              return {
                ...prev,
                name: dbP.full_name || savedData?.full_name || savedData?.name || prev.name,
                nmsNo: dbP.nms_number || savedData?.nms_number || savedData?.nmsNo || prev.nmsNo,
                company: effectiveCompany,
                squad: dbP.squad || savedData?.squad || (effectiveCompany ? effectiveCompany.replace(/\s*Company\s*/i, '').trim() : prev.squad),
                homeCell: dbP.home_cell || savedData?.home_cell || savedData?.homeCell || computedChapter.name,
                rankAppointment: dbP.rank_appointment || savedData?.rank_appointment || savedData?.rankAppointment || prev.rankAppointment,
                setAppointment: dbP.set_appointment || savedData?.set_appointment || savedData?.setAppointment || prev.setAppointment,
                dob: dbP.dob || savedData?.dob || prev.dob,
                stateOfOrigin: dbP.state_of_origin || savedData?.state_of_origin || savedData?.stateOfOrigin || prev.stateOfOrigin,
                stateOfResidence: dbP.state_of_residence || savedData?.state_of_residence || savedData?.stateOfResidence || prev.stateOfResidence,
                address: dbP.address || savedData?.address || prev.address,
                maritalStatus: dbP.marital_status || savedData?.marital_status || savedData?.maritalStatus || prev.maritalStatus,
                email: dbP.email || savedData?.email || prev.email,
                phone: dbP.phone || savedData?.phone || prev.phone,
                occupation: dbP.occupation || savedData?.occupation || prev.occupation,
                industry: dbP.industry || savedData?.industry || prev.industry,
                business: dbP.business || savedData?.business || prev.business,
                skills: dbP.skills || savedData?.skills || prev.skills,
                professionalQualifications: dbP.professional_qualifications || savedData?.professional_qualifications || savedData?.professionalQualifications || prev.professionalQualifications,
                bloodGroup: dbP.blood_group || savedData?.blood_group || savedData?.bloodGroup || prev.bloodGroup,
                genotype: dbP.genotype || savedData?.genotype || prev.genotype,
                nextOfKin: dbP.next_of_kin || savedData?.next_of_kin || savedData?.nextOfKin || prev.nextOfKin,
                relationship: dbP.relationship || savedData?.relationship || prev.relationship,
                nextOfKinPhone: dbP.next_of_kin_phone || savedData?.next_of_kin_phone || savedData?.nextOfKinPhone || prev.nextOfKinPhone,
                avatarUrl: cachedAvatar || dbP.avatar_url || savedData?.avatar_url || savedData?.avatarUrl || prev.avatarUrl,
                isLiveProfile: true,
                registeredAt: dbP.created_at || '',
              };
            });
            return;
          }
        }
      } catch (err) {
        console.error('API profile fetch error:', err);
      } finally {
        setLoadingProfile(false);
      }

      if (savedData) {
        const computedChapter = getChapterForMember(
          savedData.home_cell || savedData.homeCell,
          savedData.state_of_residence || savedData.stateOfResidence
        );
        setProfile((prev) => {
          const effectiveCompany = savedData.company || prev.company;
          return {
            ...prev,
            name: savedData.full_name || savedData.name || prev.name,
            nmsNo: savedData.nms_number || savedData.nmsNo || prev.nmsNo,
            company: effectiveCompany,
            squad: savedData.squad || (effectiveCompany ? effectiveCompany.replace(/\s*Company\s*/i, '').trim() : prev.squad),
            homeCell: savedData.home_cell || savedData.homeCell || computedChapter.name,
            rankAppointment: savedData.rank_appointment || savedData.rankAppointment || prev.rankAppointment,
            setAppointment: savedData.set_appointment || savedData.setAppointment || prev.setAppointment,
            dob: savedData.dob || prev.dob,
            stateOfOrigin: savedData.state_of_origin || savedData.stateOfOrigin || prev.stateOfOrigin,
            stateOfResidence: savedData.state_of_residence || savedData.stateOfResidence || prev.stateOfResidence,
            address: savedData.address || prev.address,
            maritalStatus: savedData.marital_status || savedData.maritalStatus || prev.maritalStatus,
            email: savedData.email || prev.email,
            phone: savedData.phone || prev.phone,
            occupation: savedData.occupation || prev.occupation,
            industry: savedData.industry || prev.industry,
            business: savedData.business || prev.business,
            skills: savedData.skills || prev.skills,
            professionalQualifications: savedData.professional_qualifications || savedData.professionalQualifications || prev.professionalQualifications,
            bloodGroup: savedData.blood_group || savedData.bloodGroup || prev.bloodGroup,
            genotype: savedData.genotype || prev.genotype,
            nextOfKin: savedData.next_of_kin || savedData.nextOfKin || prev.nextOfKin,
            relationship: savedData.relationship || prev.relationship,
            nextOfKinPhone: savedData.next_of_kin_phone || savedData.nextOfKinPhone || prev.nextOfKinPhone,
            avatarUrl: cachedAvatar || savedData.avatar_url || savedData.avatarUrl || prev.avatarUrl,
            isLiveProfile: true,
          };
        });
      }
    }

    loadProfile();
  }, []);

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (JPEG, PNG, WEBP).');
      return;
    }

    // 5MB maximum file size check
    const MAX_SIZE_BYTES = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      alert(`Selected image exceeds the 5MB maximum file size limit (${(file.size / (1024 * 1024)).toFixed(2)}MB). Please choose a photo under 5MB.`);
      e.target.value = '';
      return;
    }

    setIsUploadingPhoto(true);

    try {
      // 1. Upload to Supabase Storage via our API endpoint
      const formData = new FormData();
      formData.append('file', file);
      formData.append('nms', profile.nmsNo);

      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        body: formData,
      });

      const resData = await res.json();

      if (res.ok && resData.ok && resData.avatar_url) {
        const finalUrl = resData.avatar_url;

        // Update local state
        setProfile((prev) => ({ ...prev, avatarUrl: finalUrl }));

        // Update session storage and local storage
        try {
          const currentStored = sessionStorage.getItem('nms08_current_profile') || localStorage.getItem('nms08_current_profile');
          const parsed = currentStored ? JSON.parse(currentStored) : {};
          parsed.avatarUrl = finalUrl;
          parsed.avatar_url = finalUrl;
          sessionStorage.setItem('nms08_current_profile', JSON.stringify(parsed));
          localStorage.setItem('nms08_current_profile', JSON.stringify(parsed));
        } catch { }

        // Update localStorage dedicated avatar keys
        try {
          if (profile.nmsNo) {
            localStorage.setItem(`nms08_avatar_${profile.nmsNo}`, finalUrl);
          }
          localStorage.setItem('nms08_active_avatar', finalUrl);
        } catch { }

        // Also ensure profile in DB has the avatar_url in sync
        if (profile.nmsNo) {
          fetch('/api/profile', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nms: profile.nmsNo,
              avatar_url: finalUrl,
            }),
          }).catch((err) => console.warn('Profile PATCH sync notice:', err));
        }

        setPhotoToastMessage('Passport photo stored and saved successfully!');
        setShowPhotoToast(true);
        setTimeout(() => setShowPhotoToast(false), 4000);
      } else {
        // Fallback to client-side data URL if offline/error
        const reader = new FileReader();
        reader.onload = (event) => {
          const dataUrl = event.target?.result as string;
          if (dataUrl) {
            setProfile((prev) => ({ ...prev, avatarUrl: dataUrl }));
            try {
              if (profile.nmsNo) localStorage.setItem(`nms08_avatar_${profile.nmsNo}`, dataUrl);
              localStorage.setItem('nms08_active_avatar', dataUrl);
            } catch { }
          }
        };
        reader.readAsDataURL(file);

        setPhotoToastMessage(resData?.message || 'Photo updated locally.');
        setShowPhotoToast(true);
        setTimeout(() => setShowPhotoToast(false), 4000);
      }
    } catch (err: any) {
      console.warn('Avatar upload exception:', err);
      // Fallback preview
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        if (dataUrl) {
          setProfile((prev) => ({ ...prev, avatarUrl: dataUrl }));
        }
      };
      reader.readAsDataURL(file);
      setPhotoToastMessage('Photo uploaded.');
      setShowPhotoToast(true);
      setTimeout(() => setShowPhotoToast(false), 4000);
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    setProfile((prev) => ({ ...prev, avatarUrl: '' }));
    try {
      const currentStored = sessionStorage.getItem('nms08_current_profile');
      if (currentStored) {
        const parsed = JSON.parse(currentStored);
        delete parsed.avatarUrl;
        delete parsed.avatar_url;
        sessionStorage.setItem('nms08_current_profile', JSON.stringify(parsed));
      }
      if (profile.nmsNo) {
        localStorage.removeItem(`nms08_avatar_${profile.nmsNo}`);
      }
      localStorage.removeItem('nms08_active_avatar');
    } catch { }

    if (profile.nmsNo) {
      fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nms: profile.nmsNo,
          avatar_url: '',
        }),
      }).catch((err) => console.warn('Profile remove error:', err));
    }

    setPhotoToastMessage('Passport photo removed.');
    setShowPhotoToast(true);
    setTimeout(() => setShowPhotoToast(false), 4000);
  };

  const handleUpdateChapter = (chapterName: string) => {
    const updatedProfile = { ...profile, homeCell: chapterName, home_cell: chapterName };
    setProfile((prev) => ({ ...prev, homeCell: chapterName }));
    try {
      const currentStored = sessionStorage.getItem('nms08_current_profile');
      const parsed = currentStored ? JSON.parse(currentStored) : {};
      parsed.homeCell = chapterName;
      parsed.home_cell = chapterName;
      sessionStorage.setItem('nms08_current_profile', JSON.stringify(parsed));
    } catch { }

    try {
      const currentStored = localStorage.getItem('nms08_current_profile');
      const parsed = currentStored ? JSON.parse(currentStored) : {};
      parsed.homeCell = chapterName;
      parsed.home_cell = chapterName;
      localStorage.setItem('nms08_current_profile', JSON.stringify(parsed));
    } catch { }

    try {
      const regSaved = localStorage.getItem('nms08_registered_members');
      if (regSaved) {
        const arr = JSON.parse(regSaved);
        if (Array.isArray(arr)) {
          const updatedMembers = arr.map((item: any) =>
            (item.nms_number || item.nmsNo) === profile.nmsNo
              ? { ...item, home_cell: chapterName, homeCell: chapterName }
              : item
          );
          localStorage.setItem('nms08_registered_members', JSON.stringify(updatedMembers));
        }
      }
    } catch { }

    setChapterCounts(calculateChapterCounts(serverMembers, updatedProfile));
    window.dispatchEvent(new Event('nms08-members-updated'));
    window.dispatchEvent(new Event('storage'));

    if (profile.nmsNo) {
      fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nms: profile.nmsNo,
          home_cell: chapterName,
        }),
      }).catch((err) => console.warn('Chapter update error:', err));
    }
    setShowChapterModal(false);
    setPhotoToastMessage(`Home Cell updated to ${chapterName}`);
    setShowPhotoToast(true);
    setTimeout(() => setShowPhotoToast(false), 4000);
  };

  const handleUpdateCompany = async (companyName: string) => {
    const derivedSquad = companyName ? companyName.replace(/\s*Company\s*/i, '').trim() : '';
    setProfile((prev) => ({ ...prev, company: companyName, squad: derivedSquad || prev.squad }));
    try {
      const currentStored = sessionStorage.getItem('nms08_current_profile');
      const parsed = currentStored ? JSON.parse(currentStored) : {};
      parsed.company = companyName;
      parsed.squad = derivedSquad;
      sessionStorage.setItem('nms08_current_profile', JSON.stringify(parsed));
    } catch { }

    try {
      const currentStored = localStorage.getItem('nms08_current_profile');
      const parsed = currentStored ? JSON.parse(currentStored) : {};
      parsed.company = companyName;
      parsed.squad = derivedSquad;
      localStorage.setItem('nms08_current_profile', JSON.stringify(parsed));
    } catch { }

    const oldCid = normalizeCompanyId(profile.company);
    const newCid = normalizeCompanyId(companyName);
    if (oldCid && newCid && oldCid !== newCid) {
      setCompanyCounts((prev) => ({
        ...prev,
        [oldCid]: Math.max(0, (prev[oldCid] || 1) - 1),
        [newCid]: (prev[newCid] || 0) + 1,
      }));
    }

    const targetNms = (profile.nmsNo || '').trim().toUpperCase();
    const updateMemberList = (raw: string | null) => {
      if (!raw) return null;
      try {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          return JSON.stringify(
            arr.map((item: any) =>
              (item.nms_number || item.nmsNo || item.nms || '').trim().toUpperCase() === targetNms
                ? { ...item, company: companyName }
                : item
            )
          );
        }
      } catch { }
      return null;
    };

    try {
      const updatedLocal = updateMemberList(localStorage.getItem('nms08_registered_members'));
      if (updatedLocal) localStorage.setItem('nms08_registered_members', updatedLocal);
      const updatedSession = updateMemberList(sessionStorage.getItem('nms08_registered_members'));
      if (updatedSession) sessionStorage.setItem('nms08_registered_members', updatedSession);
    } catch { }

    window.dispatchEvent(new Event('nms08-company-updated'));
    window.dispatchEvent(new Event('nms08-members-updated'));
    window.dispatchEvent(new Event('storage'));

    if (profile.nmsNo) {
      try {
        await fetch('/api/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nms: profile.nmsNo,
            company: companyName,
          }),
        });
      } catch (err) {
        console.warn('Company update error:', err);
      }
    }
    setShowCompanyModal(false);
    setPhotoToastMessage(`Company Affiliation updated to ${companyName}`);
    setShowPhotoToast(true);
    setTimeout(() => setShowPhotoToast(false), 4000);
  };

  const openEditProfile = () => {
    setProfileEditForm({
      fullName: profile.name || '',
      company: profile.company || 'Alpha Company',
      homeCell: profile.homeCell || 'Abuja Executive Chapter',
      phone: profile.phone || '',
      rankAppointment: profile.rankAppointment || '',
      setAppointment: profile.setAppointment || '',
      dob: profile.dob || '',
      stateOfOrigin: profile.stateOfOrigin || '',
      stateOfResidence: profile.stateOfResidence || '',
      address: profile.address || '',
      maritalStatus: profile.maritalStatus || 'Single',
      occupation: profile.occupation || '',
      industry: profile.industry || '',
      business: profile.business || '',
      skills: profile.skills || '',
      professionalQualifications: profile.professionalQualifications || '',
      bloodGroup: profile.bloodGroup || '',
      genotype: profile.genotype || '',
      nextOfKin: profile.nextOfKin || '',
      relationship: profile.relationship || '',
      nextOfKinPhone: profile.nextOfKinPhone || '',
    });
    setShowEditProfileModal(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditProfileSaving(true);
    try {
      const derivedSquad = profileEditForm.company
        ? profileEditForm.company.replace(/\s*Company\s*/i, '').trim()
        : profile.squad;
      const updated = {
        ...profile,
        ...profileEditForm,
        name: profileEditForm.fullName?.trim() || profile.name,
        squad: derivedSquad || profile.squad,
      };
      setProfile(updated);

      try {
        const stored = sessionStorage.getItem('nms08_current_profile');
        const parsed = stored ? JSON.parse(stored) : {};
        Object.assign(parsed, profileEditForm);
        parsed.full_name = profileEditForm.fullName?.trim() || parsed.full_name || profile.name;
        parsed.name = parsed.full_name;
        parsed.home_cell = profileEditForm.homeCell;
        parsed.squad = derivedSquad;
        sessionStorage.setItem('nms08_current_profile', JSON.stringify(parsed));
      } catch { }

      try {
        const stored = localStorage.getItem('nms08_current_profile');
        const parsed = stored ? JSON.parse(stored) : {};
        Object.assign(parsed, profileEditForm);
        parsed.full_name = profileEditForm.fullName?.trim() || parsed.full_name || profile.name;
        parsed.name = parsed.full_name;
        parsed.home_cell = profileEditForm.homeCell;
        parsed.squad = derivedSquad;
        localStorage.setItem('nms08_current_profile', JSON.stringify(parsed));
      } catch { }

      if (profile.nmsNo) {
        const saveRes = await fetch('/api/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nms: profile.nmsNo,
            full_name: profileEditForm.fullName?.trim() || undefined,
            company: profileEditForm.company,
            home_cell: profileEditForm.homeCell,
            phone: profileEditForm.phone,
            rank_appointment: profileEditForm.rankAppointment,
            set_appointment: profileEditForm.setAppointment,
            dob: profileEditForm.dob,
            state_of_origin: profileEditForm.stateOfOrigin,
            state_of_residence: profileEditForm.stateOfResidence,
            address: profileEditForm.address,
            marital_status: profileEditForm.maritalStatus,
            occupation: profileEditForm.occupation,
            industry: profileEditForm.industry,
            business: profileEditForm.business,
            skills: profileEditForm.skills,
            professional_qualifications: profileEditForm.professionalQualifications,
            blood_group: profileEditForm.bloodGroup,
            genotype: profileEditForm.genotype,
            next_of_kin: profileEditForm.nextOfKin,
            relationship: profileEditForm.relationship,
            next_of_kin_phone: profileEditForm.nextOfKinPhone,
          }),
        });
        const saveJson = await saveRes.json().catch(() => null);
        if (!saveRes.ok || !saveJson?.ok) {
          setPhotoToastMessage(saveJson?.message || 'Could not save particulars to server. Please try again.');
          setShowPhotoToast(true);
          setTimeout(() => setShowPhotoToast(false), 5000);
          return;
        }
        if (saveJson?.profile) {
          try {
            const syncToStorage = (storage: Storage) => {
              const raw = storage.getItem('nms08_current_profile');
              const base = raw ? JSON.parse(raw) : {};
              const merged = {
                ...base,
                ...saveJson.profile,
                name: saveJson.profile.full_name || base.name,
                nmsNo: saveJson.profile.nms_number || base.nmsNo,
                homeCell: saveJson.profile.home_cell || base.homeCell,
              };
              storage.setItem('nms08_current_profile', JSON.stringify(merged));
            };
            syncToStorage(sessionStorage);
            syncToStorage(localStorage);
          } catch { }
        }
      }

      if (profileEditForm.company && profileEditForm.company !== profile.company) {
        const prevId = normalizeCompanyId(profile.company);
        const nextId = normalizeCompanyId(profileEditForm.company);
        if (prevId && nextId && prevId !== nextId) {
          setCompanyCounts((prev) => ({
            ...prev,
            [prevId]: Math.max(0, (prev[prevId] || 1) - 1),
            [nextId]: (prev[nextId] || 0) + 1,
          }));
        }
        window.dispatchEvent(new Event('nms08-company-updated'));
      }

      const targetNms = (profile.nmsNo || '').trim().toUpperCase();
      const updateMemberList = (raw: string | null) => {
        if (!raw) return null;
        try {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) {
            return JSON.stringify(
              arr.map((item: any) =>
                (item.nms_number || item.nmsNo || item.nms || '').trim().toUpperCase() === targetNms
                  ? {
                    ...item,
                    company: profileEditForm.company || item.company,
                    home_cell: profileEditForm.homeCell || item.home_cell,
                    homeCell: profileEditForm.homeCell || item.homeCell,
                    state_of_residence: profileEditForm.stateOfResidence || item.state_of_residence,
                    stateOfResidence: profileEditForm.stateOfResidence || item.stateOfResidence,
                    address: profileEditForm.address || item.address,
                  }
                  : item
              )
            );
          }
        } catch { }
        return null;
      };

      try {
        const updatedLocal = updateMemberList(localStorage.getItem('nms08_registered_members'));
        if (updatedLocal) localStorage.setItem('nms08_registered_members', updatedLocal);
        const updatedSession = updateMemberList(sessionStorage.getItem('nms08_registered_members'));
        if (updatedSession) sessionStorage.setItem('nms08_registered_members', updatedSession);
      } catch { }

      setChapterCounts(calculateChapterCounts(serverMembers, updated));
      window.dispatchEvent(new Event('nms08-members-updated'));
      window.dispatchEvent(new Event('storage'));

      setShowEditProfileModal(false);
      setPhotoToastMessage('Personal particulars saved successfully!');
      setShowPhotoToast(true);
      setTimeout(() => setShowPhotoToast(false), 4000);
    } catch (err) {
      console.error('Error saving profile particulars:', err);
    } finally {
      setEditProfileSaving(false);
    }
  };

  const unreadNotificationsCount = notifications.filter(n => !n.isRead).length;

  const handleWelfareSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!welfareForm.amount) return;
    const newClaim = {
      id: `wel-${Date.now().toString().slice(-3)}`,
      memberId: profile.id,
      memberName: profile.name,
      type: welfareForm.type as any,
      amountRequested: Number(welfareForm.amount),
      status: 'Under Review' as const,
      dateFiled: 'Just Now',
      description: welfareForm.description || 'Submitted via Member Portal',
    };
    setWelfareClaims([newClaim, ...welfareClaims]);
    setShowWelfareModal(false);
    setWelfareForm({ type: 'Medical', amount: '', description: '' });
  };

  const handleOpenEmploymentModal = () => {
    setEmploymentResult(null);
    setEmploymentForm({
      industry: profile.industry || '',
      skills: profile.skills || '',
      jobInterest: '',
      preferredLocation: profile.stateOfResidence || '',
    });
    setShowEmploymentModal(true);
  };

  const handleEmploymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmploymentResult(null);

    const ind = employmentForm.industry.trim();
    const skl = employmentForm.skills.trim();
    const jb = employmentForm.jobInterest.trim();

    if (!ind) {
      setEmploymentResult({ tone: 'err', message: 'Please specify your industry sector.' });
      return;
    }
    if (!skl) {
      setEmploymentResult({ tone: 'err', message: 'Please specify your key skills & competencies.' });
      return;
    }
    if (!jb) {
      setEmploymentResult({ tone: 'err', message: 'Please describe the type of jobs or roles you are interested in.' });
      return;
    }

    setEmploymentSubmitting(true);
    try {
      const res = await fetch('/api/employment-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nms_number: profile.nmsNo || '',
          full_name: profile.name,
          company: profile.company,
          phone: profile.phone,
          email: profile.email,
          industry: ind,
          skills: skl,
          job_interest: jb,
          preferred_location: employmentForm.preferredLocation.trim(),
        }),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.ok) {
        // Update local profile with skills & industry so they persist
        setProfile((prev) => ({
          ...prev,
          industry: ind,
          skills: skl,
        }));

        try {
          if (typeof window !== 'undefined') {
            const rawStored = localStorage.getItem('nms08_current_profile');
            if (rawStored) {
              const parsed = JSON.parse(rawStored);
              parsed.industry = ind;
              parsed.skills = skl;
              localStorage.setItem('nms08_current_profile', JSON.stringify(parsed));
            }
          }
        } catch { }

        setEmploymentResult({
          tone: 'ok',
          message: 'Employment request submitted successfully! An administrative notification has been sent to the alumni employment desk.',
        });

        setTimeout(() => {
          setShowEmploymentModal(false);
          setEmploymentResult(null);
        }, 2200);
      } else {
        setEmploymentResult({
          tone: 'err',
          message: data?.message || 'Could not submit your request. Please try again.',
        });
      }
    } catch {
      setEmploymentResult({
        tone: 'err',
        message: 'Network error. Please check your connection and try again.',
      });
    } finally {
      setEmploymentSubmitting(false);
    }
  };

  const markAllRead = () => {
    setNotifications(notifications.map(n => ({ ...n, isRead: true })));
  };

  const userCompany = COMPANIES_LIST.find(c =>
    profile.company && c.name.toLowerCase().includes(profile.company.toLowerCase().split(' ')[0])
  ) || COMPANIES_LIST[0];

  const userCompanyId = normalizeCompanyId(profile.company) || userCompany.id;
  const userCompanyMemberCount = companyCounts[userCompanyId] ?? 0;
  const userCompanyComplianceRate = companyCompliance[userCompanyId] ?? 0;

  const effectiveSquad = profile.squad && profile.squad.toLowerCase() !== 'alpha' || (profile.company && profile.company.toLowerCase().includes('alpha'))
    ? profile.squad || (profile.company ? profile.company.replace(/\s*Company\s*/i, '').trim() : userCompany.name.replace(/\s*Company\s*/i, '').trim())
    : (profile.company ? profile.company.replace(/\s*Company\s*/i, '').trim() : userCompany.name.replace(/\s*Company\s*/i, '').trim());

  const userChapter = getChapterForMember(profile.homeCell, profile.stateOfResidence);

  // Profile completeness check — only prompt for essential missing particulars
  // so members who already filled their profile aren't repeatedly asked for optional fields.
  const profileDetailChecks: Array<{ label: string; value: string }> = [
    { label: 'Date of Birth', value: profile.dob },
    { label: 'Phone / WhatsApp', value: profile.phone },
    { label: 'State of Origin', value: profile.stateOfOrigin },
    { label: 'State of Residence', value: profile.stateOfResidence },
  ];
  const missingProfileFields = profileDetailChecks
    .filter((f) => !f.value || !String(f.value).trim())
    .map((f) => f.label);
  const showProfileReminder =
    profile.isLiveProfile && !profileReminderDismissed && missingProfileFields.length > 0;

  const dismissProfileReminder = () => {
    setProfileReminderDismissed(true);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('nms08_profile_reminder_dismissed', 'true');
      } catch { }
    }
  };

  // Fetch admin broadcast announcements and live company data
  useEffect(() => {
    const loadAnnouncements = async () => {
      try {
        const res = await fetch('/api/announcements');
        if (res.ok) {
          const data = await res.json();
          if (data.ok && Array.isArray(data.announcements)) {
            setAdminBroadcasts(data.announcements.filter((a: any) => a.active !== false));
          }
        }
      } catch {
        if (typeof window !== 'undefined') {
          try {
            const stored = localStorage.getItem('nms08_admin_announcements');
            if (stored) setAdminBroadcasts(JSON.parse(stored));
          } catch { }
        }
      }
    };

    loadAnnouncements();

    const loadCompanies = async () => {
      try {
        const res = await fetch('/api/companies');
        if (res.ok) {
          const data = await res.json();
          if (data.ok && data.counts) {
            const merged = getRegisteredCountsFromStorage(data.counts, data.members);
            setCompanyCounts(merged);
            if (data.chapterCounts) {
              setChapterCounts((prev) => calculateChapterCounts(serverMembers, profile, data.chapterCounts));
            }
            if (Array.isArray(data.companies)) {
              const compMap: Record<string, number> = {};
              data.companies.forEach((c: any) => {
                compMap[c.id] = c.duesComplianceRate || 0;
              });
              setCompanyCompliance(compMap);
            }
            return;
          }
        }
      } catch (err) {
        console.warn('Failed to load companies:', err);
      }
      setCompanyCounts(getRegisteredCountsFromStorage());
    };

    loadCompanies();

    const loadTreasury = async () => {
      try {
        const res = await fetch('/api/admin/members');
        if (res.ok) {
          const data = await res.json();
          if (data?.metrics) {
            setTreasuryMetrics({
              totalDuesCollected: data.metrics.totalDuesCollected || 0,
              complianceRate: data.metrics.complianceRate || 0,
              targetDues: data.metrics.targetDues || 0,
            });
          }
          if (Array.isArray(data?.members)) {
            setServerMembers(data.members);
            setChapterCounts(calculateChapterCounts(data.members, profile, data.chapterCounts));
          } else if (data?.chapterCounts) {
            setChapterCounts((prev) => calculateChapterCounts(serverMembers, profile, data.chapterCounts));
          }
        }
      } catch (err) {
        console.error('Failed to load treasury metrics:', err);
      }
    };
    loadTreasury();

    if (typeof window !== 'undefined') {
      try {
        const dismissed = localStorage.getItem('nms08_dismissed_announcements');
        if (dismissed) setDismissedBroadcasts(JSON.parse(dismissed));
      } catch { }
      try {
        if (localStorage.getItem('nms08_profile_reminder_dismissed') === 'true') {
          setProfileReminderDismissed(true);
        }
      } catch { }
    }

    const handleUpdate = () => loadAnnouncements();
    const handleCompanyUpdate = () => loadCompanies();

    window.addEventListener('nms08-announcements-updated', handleUpdate);
    window.addEventListener('nms08-company-updated', handleCompanyUpdate);
    window.addEventListener('nms08-members-updated', handleCompanyUpdate);
    window.addEventListener('storage', handleUpdate);
    window.addEventListener('storage', handleCompanyUpdate);

    return () => {
      window.removeEventListener('nms08-announcements-updated', handleUpdate);
      window.removeEventListener('nms08-company-updated', handleCompanyUpdate);
      window.removeEventListener('nms08-members-updated', handleCompanyUpdate);
      window.removeEventListener('storage', handleUpdate);
      window.removeEventListener('storage', handleCompanyUpdate);
    };
  }, []);

  const handleDismissAnnouncement = (id: string) => {
    const updated = [...dismissedBroadcasts, id];
    setDismissedBroadcasts(updated);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('nms08_dismissed_announcements', JSON.stringify(updated));
      } catch { }
    }
  };

  const visibleBroadcasts = adminBroadcasts.filter(
    (a) => !dismissedBroadcasts.includes(a.id)
  );

  // ---------- Dues & Goodwill payments (Paystack) ----------
  const refreshDuesStatus = useCallback(async () => {
    const nms = profile.nmsNo;
    if (!nms || nms.includes('----')) return;
    try {
      const res = await fetch(`/api/payments?nms=${encodeURIComponent(nms)}`, { cache: 'no-store' });
      const data = await res.json();
      if (data?.ok) {
        setDuesStatus({
          duesPaid: !!data.duesPaid,
          duesPaidAmount: Number(data.duesPaidAmount) || 0,
          duesOutstanding: Number(data.duesOutstanding) || 0,
          goodwillTotal: Number(data.goodwillTotal) || 0,
        });
      }
    } catch {
      /* status is best-effort */
    }
  }, [profile.nmsNo]);

  useEffect(() => {
    refreshDuesStatus();

    // Dues can also be verified manually from the admin panel, so poll for
    // updates and refresh whenever the member returns to the tab.
    const interval = setInterval(refreshDuesStatus, 30000);
    const handleFocus = () => refreshDuesStatus();
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [refreshDuesStatus]);

  const duesOutstanding = duesStatus.duesOutstanding;

  const startPaystackPayment = async (action: PaymentAction, amountNgn: number) => {
    const purpose: PaymentPurpose = action === 'goodwill' ? 'goodwill' : 'dues';
    const scope: DuesScope = action === 'dues-annual' ? 'annual' : 'monthly';
    setPaymentResult(null);

    if (!profile.email || !profile.email.includes('@')) {
      setPaymentResult({
        scope: action,
        status: 'error',
        message: 'Please add a valid email address to your profile before making a payment.',
      });
      return;
    }
    if (!Number.isFinite(amountNgn) || amountNgn <= 0) {
      setPaymentResult({ scope: action, status: 'error', message: 'Please enter a valid amount.' });
      return;
    }
    if (!isPaystackConfigured()) {
      setPaymentResult({
        scope: action,
        status: 'error',
        message:
          'The Paystack gateway is not configured yet. Ask the platform administrator to add the Paystack API keys to the environment.',
      });
      return;
    }

    setPaymentBusy(action);

    // Guarantees the button can never stay stuck on "Processing…": whichever
    // path we exit through, the busy state is always cleared.
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (watchdog) {
        clearTimeout(watchdog);
        watchdog = undefined;
      }
      setPaymentBusy(null);
    };

    try {
      const ready = await loadPaystackScript();
      if (!ready || !window.PaystackPop) {
        finish();
        setPaymentResult({
          scope: action,
          status: 'error',
          message: 'Unable to load the Paystack checkout. Please check your connection and try again.',
        });
        return;
      }

      const reference = buildPaymentReference(purpose);

      // Safety net: if Paystack never reports back, unfreeze the UI.
      watchdog = setTimeout(() => {
        watchdog = undefined;
        setPaymentBusy(null);
        setPaymentResult({
          scope: action,
          status: 'error',
          message:
            'The Paystack checkout did not open. Please allow pop-ups for this site (or disable any ad-blocker) and try again.',
        });
      }, 120000);

      const paystack = new window.PaystackPop();
      paystack.newTransaction({
        key: PAYSTACK_PUBLIC_KEY,
        email: profile.email,
        amount: Math.round(amountNgn * 100),
        currency: 'NGN',
        reference,
        ...(PAYSTACK_SPLIT_CODE ? { split_code: PAYSTACK_SPLIT_CODE } : {}),
        metadata: {
          custom_fields: [
            { display_name: 'NMS Number', variable_name: 'nms_number', value: profile.nmsNo },
            {
              display_name: 'Payment Purpose',
              variable_name: 'purpose',
              value:
                purpose === 'dues'
                  ? scope === 'annual'
                    ? 'Annual Dues (Yearly Settlement)'
                    : 'Monthly Dues'
                  : 'Goodwill Donation',
            },
          ],
        },
        onSuccess: async (transaction) => {
          try {
            const res = await fetch('/api/payments', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                reference: transaction?.reference || reference,
                nms_number: profile.nmsNo,
                full_name: profile.name,
                company: profile.company,
                purpose,
                scope,
              }),
            });
            const data = await res.json();
            if (data?.ok) {
              setPaymentResult({
                scope: action,
                status: 'success',
                message:
                  purpose === 'dues'
                    ? `Your 2026 ${scope === 'annual' ? 'full-year' : 'monthly'} dues of ${formatNaira(amountNgn)} have been received. Reference: ${data.reference}`
                    : `Thank you, Ex-Boy! Your goodwill donation of ${formatNaira(amountNgn)} has been received. Reference: ${data.reference}`,
              });
              await refreshDuesStatus();
            } else {
              setPaymentResult({
                scope: action,
                status: 'error',
                message:
                  data?.message ||
                  'We could not confirm your payment. Please keep your reference and contact the secretariat.',
              });
            }
          } catch (err: any) {
            setPaymentResult({
              scope: action,
              status: 'error',
              message: err?.message || 'Payment verification failed. Please try again.',
            });
          } finally {
            finish();
          }
        },
        onCancel: () => {
          finish();
        },
        onError: (error) => {
          finish();
          setPaymentResult({
            scope: action,
            status: 'error',
            message: error?.message || 'Paystack could not start this transaction. Please try again.',
          });
        },
      });
    } catch (err: any) {
      finish();
      setPaymentResult({
        scope: action,
        status: 'error',
        message: err?.message || 'Could not start the Paystack checkout. Please try again.',
      });
    }
  };

  // Initials-based identity chip (no personal photo on the governance platform)
  const nameInitials =
    profile.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'NMS';

  if (isAuthed === false) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <Card className="glass-panel p-8 sm:p-12 text-center space-y-6 rounded-3xl border border-slate-200 shadow-apple-md">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-900/10 border border-emerald-900/20 flex items-center justify-center">
            <Image src={militaryManSvg} alt="Ex-Boy Portal" width={40} height={40} className="w-10 h-10 object-contain" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Ex-Boy Portal Authentication Required</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Please sign in with your NMS Service Number and Password to access your official membership records, dues receipts, welfare claims, and official documents.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Button variant="emerald" onClick={() => window.location.href = '/login'} className="gap-2">
              Sign In to Member Portal
            </Button>
            <Button variant="outline" onClick={() => window.location.href = '/register'} className="gap-2">
              Register Membership
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Hidden File Input for Avatar Upload */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoUpload}
        className="hidden"
        aria-hidden="true"
      />

      {/* Toast Notifications */}
      {showReceiptToast && (
        <div className="fixed bottom-6 right-6 z-50 glass-emerald px-6 py-4 rounded-3xl shadow-apple-lg flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
          <div>
            <p className="text-sm font-semibold">Receipt Downloaded</p>
            <p className="text-xs text-emerald-100">Official 2026 NMS 08 Dues Receipt #NMS08-8921 saved.</p>
          </div>
        </div>
      )}

      {showPhotoToast && (
        <div className="fixed bottom-6 right-6 z-50 glass-emerald px-6 py-4 rounded-3xl shadow-apple-lg flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
          <div>
            <p className="text-sm font-semibold">Profile Updated</p>
            <p className="text-xs text-emerald-100">{photoToastMessage}</p>
          </div>
        </div>
      )}

      {/* Hero Welcome Banner (Apple Glassmorphism style - Sleek Responsive Layout) */}
      <Card variant="emerald" className="relative overflow-hidden p-4 sm:p-7 md:p-9 shadow-apple-glow border border-emerald-400/30">
        {/* Subtle Watermark Logo with controlled mobile positioning */}
        <div className="absolute -right-6 -bottom-8 sm:-right-8 sm:-bottom-8 opacity-10 sm:opacity-20 pointer-events-none select-none">
          <Image
            src={mainLogo}
            alt="NMS 08 Watermark Logo"
            width={240}
            height={240}
            className="w-36 sm:w-56 md:w-64 h-auto object-contain"
          />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 sm:gap-6">
          {/* Main Member Profile Presentation */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5 sm:gap-5 flex-1 min-w-0">
            {/* Top row with Avatar + Member summary on mobile */}
            <div className="flex items-center gap-3.5 sm:gap-5 w-full sm:w-auto">
              {/* Passport Photo Avatar with upload trigger */}
              <div className="relative group shrink-0">
                <div
                  onClick={() => avatarInputRef.current?.click()}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-emerald-950/50 ring-2 sm:ring-4 ring-white/30 shadow-xl overflow-hidden flex items-center justify-center cursor-pointer relative transition-all group-hover:ring-white/50"
                  title="Click to upload or update Ex-Boy passport photo"
                >
                  {isUploadingPhoto ? (
                    <div className="flex flex-col items-center justify-center p-2 text-center text-emerald-200">
                      <div className="w-5 h-5 border-2 border-emerald-300/30 border-t-emerald-300 rounded-full animate-spin mb-1" />
                      <span className="text-[9px] font-semibold">Uploading...</span>
                    </div>
                  ) : profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-white font-extrabold text-xl sm:text-2xl tracking-wide">{nameInitials}</span>
                  )}
                  {!isUploadingPhoto && (
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-white drop-shadow" />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isUploadingPhoto}
                  className="absolute -bottom-1 -right-1 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-emerald-400 hover:bg-emerald-300 border-2 border-white flex items-center justify-center text-emerald-950 shadow-md transition-transform hover:scale-110 disabled:opacity-50"
                  title="Upload / Change Photo (Max 5MB)"
                >
                  <Camera className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-950" />
                </button>

                {profile.avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 hover:bg-rose-600 border border-white flex items-center justify-center text-white shadow-md transition-transform hover:scale-110"
                    title="Remove Photo"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Mobile-only inline summary next to avatar */}
              <div className="sm:hidden flex-1 min-w-0 space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-200/90 block">
                  Welcome back,
                </span>
                <h1 className="text-base font-extrabold text-white tracking-tight leading-snug line-clamp-2">
                  {profile.name}
                </h1>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Badge variant="outline" className="bg-emerald-950/60 text-emerald-200 border-white/20 font-mono text-[10px] px-2 py-0.5">
                    {profile.nmsNo}
                  </Badge>
                  {profile.isLiveProfile && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-200 bg-emerald-400/20 px-2 py-0.5 rounded-full border border-emerald-400/30 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Verified
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Desktop / Tablet Details & Badges */}
            <div className="space-y-1.5 flex-1 min-w-0 w-full">
              {/* Badges Row */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <Badge variant="outline" className="bg-white/20 text-white border-white/30 flex items-center gap-1 text-[10px] sm:text-xs py-0.5 px-2.5">
                  <Image src={militaryManSvg} alt="Ex-Boy Member" width={13} height={13} className="w-3 h-3 sm:w-3.5 sm:h-3.5 object-contain" />
                  <span>{profile.membershipStatus} Member</span>
                </Badge>
                <Badge variant="outline" className="hidden sm:inline-flex bg-emerald-950/50 text-emerald-100 border-white/20 font-mono text-xs py-0.5 px-2.5">
                  {profile.nmsNo}
                </Badge>
                {profile.isLiveProfile && (
                  <Badge variant="outline" className="hidden sm:inline-flex bg-emerald-400/20 text-emerald-200 border-emerald-400/30 text-xs py-0.5 px-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse mr-1.5" />
                    Live Verified
                  </Badge>
                )}
              </div>

              {/* Desktop Greeting & Name */}
              <div className="hidden sm:block">
                <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight leading-tight">
                  Welcome, {profile.name}
                </h1>
              </div>

              {/* Affiliation Tags (Company & Chapter) */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-emerald-100 pt-0.5">
                <span className="inline-flex items-center gap-1.5 bg-emerald-950/40 px-2.5 py-1 rounded-xl border border-white/10 text-[11px] sm:text-xs font-medium text-emerald-100">
                  <Shield className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  {profile.company}
                </span>
                <span className="inline-flex items-center gap-1.5 bg-emerald-950/40 px-2.5 py-1 rounded-xl border border-white/10 text-[11px] sm:text-xs font-medium text-emerald-100">
                  <MapPin className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  {userChapter.name}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons Bar */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 sm:self-center w-full lg:w-auto pt-2.5 lg:pt-0 border-t border-white/10 lg:border-t-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleOpenEmploymentModal}
              icon={<Briefcase className="w-3.5 h-3.5 text-amber-700" />}
              className="flex-1 sm:flex-initial justify-center shadow-apple-md font-bold text-xs py-2 sm:py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200"
            >
              Seeking Employment
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowWelfareModal(true)}
              icon={<Heart className="w-4 h-4 text-emerald-600 fill-emerald-600" />}
              className="flex-1 sm:flex-initial justify-center shadow-apple-md font-bold text-xs py-2 sm:py-2.5"
            >
              Request Welfare
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowEditProfileModal(true)}
              icon={<Edit2 className="w-3.5 h-3.5 text-white" />}
              className="flex-1 sm:flex-initial justify-center bg-white/10 hover:bg-white/20 text-white border-white/30 text-xs py-2 sm:py-2.5"
            >
              Edit Profile
            </Button>
          </div>
        </div>
      </Card>

      {/* PROFILE COMPLETION REMINDER */}
      {showProfileReminder && (
        <div className="p-4 sm:p-5 rounded-3xl border shadow-apple-sm bg-amber-50/90 border-amber-300 text-amber-950 ring-1 ring-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-3 duration-300">
          <div className="flex items-start gap-3.5 flex-1">
            <div className="p-2 rounded-2xl shrink-0 mt-0.5 flex items-center justify-center bg-amber-200 text-amber-800">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="amber" size="sm">ACTION REQUIRED</Badge>
                <h3 className="font-bold text-sm text-slate-900">Complete your profile</h3>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed font-normal">
                You have {missingProfileFields.length} detail{missingProfileFields.length === 1 ? '' : 's'} left to add to complete your membership dossier:{' '}
                <span className="font-semibold">{missingProfileFields.join(', ')}</span>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <Button
              variant="emerald"
              size="sm"
              className="text-xs"
              onClick={openEditProfile}
              icon={<Edit2 className="w-3.5 h-3.5" />}
            >
              Complete Profile
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={dismissProfileReminder}
              className="text-xs text-slate-500 hover:text-slate-800 hover:bg-black/5"
              icon={<X className="w-3.5 h-3.5" />}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {/* OFFICIAL EXECUTIVE ANNOUNCEMENTS & NOTIFICATIONS (Requested by user) */}
      {visibleBroadcasts.length > 0 && (
        <div className="space-y-3 animate-in fade-in slide-in-from-top-3 duration-300">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Image src={speakerSvg} alt="Speaker Broadcast" width={16} height={16} className="w-4 h-auto object-contain" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Official Secretariat Notifications ({visibleBroadcasts.length})
              </span>
            </div>
            {dismissedBroadcasts.length > 0 && (
              <button
                onClick={() => {
                  setDismissedBroadcasts([]);
                  if (typeof window !== 'undefined') {
                    localStorage.removeItem('nms08_dismissed_announcements');
                  }
                }}
                className="text-[11px] text-emerald-700 hover:text-emerald-800 underline font-medium"
              >
                Restore Hidden Notices
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {visibleBroadcasts.map((ann) => {
              const isUrgent = ann.severity === 'urgent';
              const isWarning = ann.severity === 'warning';

              return (
                <div
                  key={ann.id}
                  className={`p-4 sm:p-5 rounded-3xl border shadow-apple-sm transition-all relative overflow-hidden flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${isUrgent
                      ? 'bg-rose-50/90 border-rose-300 text-rose-950 ring-1 ring-rose-200'
                      : isWarning
                        ? 'bg-amber-50/90 border-amber-300 text-amber-950 ring-1 ring-amber-200'
                        : 'bg-emerald-50/80 border-emerald-300/80 text-emerald-950'
                    }`}
                >
                  <div className="flex items-start gap-3.5 flex-1">
                    <div
                      className={`p-2 rounded-2xl shrink-0 mt-0.5 flex items-center justify-center ${isUrgent
                          ? 'bg-rose-200 text-rose-800'
                          : isWarning
                            ? 'bg-amber-200 text-amber-800'
                            : 'bg-emerald-200 text-emerald-800'
                        }`}
                    >
                      {isUrgent ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <Image src={speakerSvg} alt="Speaker" width={16} height={16} className="w-4 h-auto object-contain" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant={isUrgent ? 'rose' : isWarning ? 'amber' : 'emerald'}
                          size="sm"
                        >
                          {isUrgent ? 'URGENT NOTICE' : isWarning ? 'IMPORTANT' : ann.type?.toUpperCase() || 'OFFICIAL'}
                        </Badge>
                        <h3 className="font-bold text-sm text-slate-900">{ann.title}</h3>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed font-normal">
                        {ann.message}
                      </p>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 pt-1">
                        <span>Issued by: {ann.postedBy || 'National Secretariat'}</span>
                        <span>•</span>
                        <span>{new Date(ann.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 self-end sm:self-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDismissAnnouncement(ann.id)}
                      className="text-xs text-slate-500 hover:text-slate-800 hover:bg-black/5"
                      icon={<X className="w-3.5 h-3.5" />}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Navigation Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {[
          { key: 'all', label: 'Dashboard Overview', icon: Sparkles, isSvg: false },
          { key: 'profile', label: 'Full Member Profile', icon: militaryManSvg, isSvg: true },
          { key: 'dues', label: 'Dues & Financials', icon: cardSvg, isSvg: true },
          { key: 'welfare', label: 'Welfare Fund', icon: Heart, isSvg: false },
          { key: 'docs', label: 'Documents', icon: FileText, isSvg: false },
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold whitespace-nowrap transition-all duration-200 ${isActive
                  ? 'bg-emerald-600 text-white shadow-apple-glow shadow-emerald-600/20'
                  : 'glass-panel text-slate-700 hover:bg-white'
                }`}
            >
              {tab.isSvg ? (
                <Image src={tab.icon as any} alt={tab.label} width={16} height={16} className={`w-4 h-4 object-contain ${isActive ? 'brightness-200' : ''}`} />
              ) : (
                <tab.icon className="w-4 h-4" />
              )}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* COMPREHENSIVE MEMBER PROFILE DOSSIER (Rendered on 'profile' tab) */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          {/* Dossier Header Banner */}
          <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white border border-emerald-900 shadow-apple-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-emerald-500 text-emerald-950">
                  Accredited Dossier
                </span>
                <span className="text-xs text-emerald-300 font-mono">
                  {profile.nmsNo}
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs text-emerald-200">{userChapter.shortName}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {profile.name}
              </h2>
              <p className="text-xs text-slate-300">
                Official NMS 08 Ex-Boys Personnel Record • {profile.company} • {profile.rankAppointment}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                className="bg-white/10 text-white border-white/20 hover:bg-white/20"
                icon={<Camera className="w-3.5 h-3.5" />}
                onClick={() => avatarInputRef.current?.click()}
              >
                {profile.avatarUrl ? 'Change Photo' : 'Upload Photo'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="bg-white/10 text-white border-white/20 hover:bg-white/20"
                icon={<Edit2 className="w-3.5 h-3.5" />}
                onClick={openEditProfile}
              >
                Edit Particulars
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="bg-white/10 text-white border-white/20 hover:bg-white/20"
                icon={<Printer className="w-3.5 h-3.5" />}
                onClick={() => window.print()}
              >
                Print Dossier
              </Button>
            </div>
          </div>


          {/* Dossier Information Grid: 6 Categorical Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* 1. Military Service & Set Identity */}
            <Card hoverEffect variant="glass">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                    <Image src={dogTagsSvg} alt="Dog Tags" width={18} height={18} className="w-4.5 h-4.5 object-contain" />
                  </div>
                  <div>
                    <CardTitle>Military Service & Identity</CardTitle>
                    <CardDescription>Nigerian Military School Record</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">NMS Service No</span>
                  <span className="font-mono font-bold text-emerald-800">{profile.nmsNo}</span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">School Company</span>
                  <span className="font-semibold text-slate-900">{profile.company}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium flex items-center gap-1.5">
                    <Image src={rankSvg} alt="Rank" width={14} height={14} className="w-3.5 h-3.5 object-contain inline-block" />
                    Rank as Boy Soldier
                  </span>
                  <span className="font-semibold text-slate-800">{profile.rankAppointment || 'Ex-Boy Soldier'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium flex items-center gap-1.5">
                    <Image src={medalSvg} alt="Medal / Appointment" width={14} height={14} className="w-3.5 h-3.5 object-contain inline-block" />
                    Set Appointment
                  </span>
                  <span className="font-semibold text-slate-800">{profile.setAppointment || 'Member'}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500 font-medium">Accreditation</span>
                  <Badge variant="emerald" size="sm">Roster Verified</Badge>
                </div>
              </CardContent>
            </Card>

            {/* 2. Personal Particulars */}
            <Card hoverEffect variant="glass">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-2xl bg-blue-100 text-blue-800">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Personal Information</CardTitle>
                    <CardDescription>Identity & Demographics</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Full Legal Name</span>
                  <span className="font-bold text-slate-900">{profile.name}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Date of Birth</span>
                  <span className="font-semibold text-slate-800">{profile.dob || 'Not specified'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Marital Status</span>
                  <span className="font-semibold text-slate-800">{profile.maritalStatus || 'Single'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">State of Origin</span>
                  <span className="font-semibold text-slate-800">{profile.stateOfOrigin || 'Nigeria'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">State of Residence</span>
                  <span className="font-semibold text-slate-800">{profile.stateOfResidence || 'FCT Abuja'}</span>
                </div>
                <div className="py-1.5">
                  <span className="text-slate-500 font-medium block mb-1">Residential Address</span>
                  <span className="font-medium text-slate-800 block text-[11px] bg-slate-50 p-2 rounded-xl">
                    {profile.address || 'Not specified'}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* 3. Contact & Communication */}
            <Card hoverEffect variant="glass">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-2xl bg-purple-100 text-purple-800">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Contact Channels</CardTitle>
                    <CardDescription>Official Communications</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium block text-[11px]">Primary Email</span>
                  <a href={`mailto:${profile.email}`} className="font-semibold text-emerald-700 hover:underline break-all">
                    {profile.email}
                  </a>
                </div>
                <div className="py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium block text-[11px]">Phone / WhatsApp</span>
                  <a href={`tel:${profile.phone}`} className="font-semibold text-slate-900 hover:underline">
                    {profile.phone || '+234 800 000 0000'}
                  </a>
                </div>
                <div className="flex justify-between items-center py-1.5">
                  <div>
                    <span className="text-slate-500 font-medium block text-[11px]">Home Cell Association</span>
                    <span className="font-semibold text-slate-800">{profile.homeCell}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 4. Professional & Career Profile */}
            <Card hoverEffect variant="glass">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-2xl bg-indigo-100 text-indigo-800">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Career & Profession</CardTitle>
                    <CardDescription>Industry & Expertise</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Occupation</span>
                  <span className="font-bold text-slate-900">{profile.occupation || 'Professional'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Industry Sector</span>
                  <span className="font-semibold text-slate-800">{profile.industry || 'Technology'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Employer / Business</span>
                  <span className="font-semibold text-slate-800">{profile.business || 'Private Practice'}</span>
                </div>
                <div className="py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium block mb-1">Qualifications</span>
                  <span className="font-medium text-slate-800 block text-[11px] bg-slate-50 p-2 rounded-xl">
                    {profile.professionalQualifications || 'B.Sc / HND'}
                  </span>
                </div>
                <div className="py-1.5">
                  <span className="text-slate-500 font-medium block mb-1">Skills & Expertise</span>
                  <span className="font-medium text-slate-800 block text-[11px] bg-slate-50 p-2 rounded-xl">
                    {profile.skills || 'Leadership, Strategy'}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* 5. Medical Emergency Data */}
            <Card hoverEffect variant="glass">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-2xl bg-rose-100 text-rose-800">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Medical Emergency</CardTitle>
                    <CardDescription>Welfare & Medical Profile</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-100 text-center">
                    <span className="text-[10px] uppercase font-bold text-rose-700 block mb-1">Blood Group</span>
                    <span className="text-xl font-extrabold text-rose-900">{profile.bloodGroup || 'O+'}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100 text-center">
                    <span className="text-[10px] uppercase font-bold text-amber-700 block mb-1">Genotype</span>
                    <span className="text-xl font-extrabold text-amber-900">{profile.genotype || 'AA'}</span>
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600">
                  <p className="font-semibold text-slate-800 mb-0.5">Welfare Committee Access</p>
                  This emergency health data is strictly reserved for medical emergency response and welfare aid assistance.
                </div>
              </CardContent>
            </Card>

            {/* 6. Next of Kin Particulars */}
            <Card hoverEffect variant="glass">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-800">
                    <Heart className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle>Next of Kin Details</CardTitle>
                    <CardDescription>Emergency Contact Record</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Next of Kin Name</span>
                  <span className="font-bold text-slate-900">{profile.nextOfKin || 'Designated Contact'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Relationship</span>
                  <span className="font-semibold text-slate-800">{profile.relationship || 'Next of Kin'}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500 font-medium">Emergency Phone</span>
                  <a href={`tel:${profile.nextOfKinPhone}`} className="font-semibold text-emerald-700 hover:underline">
                    {profile.nextOfKinPhone || 'Not specified'}
                  </a>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Secondary Affiliation Cards (Company & Home Cell) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            {/* COMPANY CARD */}
            <Card hoverEffect variant="glass">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Image src={tankSvg} alt="Company Tank" width={20} height={20} className="w-5 h-5 object-contain" />
                  </div>
                  <div>
                    <CardTitle>Company Affiliation</CardTitle>
                    <CardDescription>{userCompany.name}</CardDescription>
                  </div>
                </div>
                <Badge variant="emerald">{userCompany.code}</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-slate-600 italic">
                  "{userCompany.motto}"
                </p>
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">Company Representative</span>
                    <span className="font-bold text-slate-900">{userCompany.representative || userCompany.commander}</span>
                  </div>
                  {userCompany.secondInCommand && (
                    <div className="flex justify-between text-xs pt-1 border-t border-emerald-200/60">
                      <span className="text-slate-600">Second-in-Command (2IC)</span>
                      <span className="font-semibold text-slate-800">{userCompany.secondInCommand}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs pt-1 border-t border-emerald-200/60">
                    <span className="text-slate-600">Active Ex-Boys</span>
                    <span className="font-bold text-emerald-800">
                      {userCompanyMemberCount} {userCompanyMemberCount === 1 ? 'Member' : 'Members'}
                    </span>
                  </div>
                </div>
                <ProgressBar
                  value={userCompanyComplianceRate}
                  label="Company Dues Compliance Rate"
                  sublabel="Based on verified dues payments"
                  color="emerald"
                />
              </CardContent>
            </Card>

            {/* HOME CELL CARD */}
            <Card hoverEffect variant="glass">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-700">
                    <Building className="w-5 h-5" />
                  </div>
                  <div>
                    <CardTitle>Home Cell Chapter</CardTitle>
                    <CardDescription>Regional Governance Network</CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="subtle">{userChapter.shortName}</Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[11px] text-emerald-700 hover:text-emerald-800 p-1 h-auto font-semibold"
                    onClick={() => setShowChapterModal(true)}
                  >
                    Change
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 divide-y divide-slate-200/60">
                  {/* Chapter Location */}
                  <div className="pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-slate-500 font-medium flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      Chapter Location
                    </span>
                    <span className="font-bold text-slate-900 sm:text-right">{userChapter.location}</span>
                  </div>

                  {/* Chapter Chairman */}
                  <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-slate-500 font-medium flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      Chapter Chairman
                    </span>
                    <span className="font-bold text-slate-900 sm:text-right">{userChapter.chairman}</span>
                  </div>

                  {/* Monthly Meetings */}
                  <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-slate-500 font-medium flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      Monthly Meetings
                    </span>
                    <span className="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-lg sm:text-right self-start sm:self-auto text-[11px]">
                      {userChapter.meetingSchedule}
                    </span>
                  </div>

                  {/* Secretariat */}
                  <div className="pt-2.5 space-y-1.5">
                    <span className="text-slate-500 font-medium flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      Secretariat Office
                    </span>
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200/90 text-[11px] font-medium text-slate-800 leading-relaxed shadow-2xs">
                      {userChapter.secretariat}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    Active Regional Ex-Boys:
                  </span>
                  <span className="font-bold text-slate-900">{chapterCounts[userChapter.id] ?? 0} Members</span>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-center text-xs text-emerald-800 border-emerald-200 hover:bg-emerald-50"
                  onClick={() => setShowChapterModal(true)}
                >
                  Change Chapter / View All Secretariats →
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* OVERVIEW CONTENT GRID (Rendered on 'all' tab) */}
      {activeTab === 'all' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

          {/* PROFILE SUMMARY CARD */}
          <Card hoverEffect variant="glass" className="md:col-span-1">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Image src={militaryManSvg} alt="Member Profile" width={20} height={20} className="w-5 h-5 object-contain" />
                </div>
                <div>
                  <CardTitle>Member Profile</CardTitle>
                  <CardDescription>Military Service Info</CardDescription>
                </div>
              </div>
              <Badge variant="emerald" dot>Verified</Badge>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Service No</span>
                <span className="font-mono font-bold text-slate-900">{profile.nmsNo}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Military Company</span>
                <span className="font-semibold text-slate-800">{profile.company}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Military Rank (NMS)</span>
                <span className="font-semibold text-slate-800">{profile.rankAppointment}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Occupation</span>
                <span className="font-semibold text-slate-800">{profile.occupation}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Email</span>
                <span className="font-semibold text-emerald-700">{profile.email}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500 font-medium">Residence</span>
                <span className="font-semibold text-slate-800">{profile.stateOfResidence}</span>
              </div>
            </CardContent>
            <CardFooter>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-center text-emerald-700 text-xs"
                onClick={() => setActiveTab('profile')}
              >
                View Complete Dossier →
              </Button>
            </CardFooter>
          </Card>

          {/* COMPANY CARD */}
          <Card hoverEffect variant="glass" className="md:col-span-1">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Image src={tankSvg} alt="Company Tank" width={20} height={20} className="w-5 h-5 object-contain" />
                </div>
                <div>
                  <CardTitle>Company Affiliation</CardTitle>
                  <CardDescription>{userCompany.name}</CardDescription>
                </div>
              </div>
              <Badge variant="emerald">{userCompany.code}</Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-slate-600 italic">
                "{userCompany.motto}"
              </p>

              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Company Representative</span>
                  <span className="font-bold text-slate-900">{userCompany.representative || userCompany.commander}</span>
                </div>
                {userCompany.secondInCommand && (
                  <div className="flex justify-between text-xs pt-1 border-t border-emerald-200/60">
                    <span className="text-slate-600">Second-in-Command (2IC)</span>
                    <span className="font-semibold text-slate-800">{userCompany.secondInCommand}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs pt-1 border-t border-emerald-200/60">
                  <span className="text-slate-600">Active Ex-Boys</span>
                  <span className="font-bold text-emerald-800">
                    {userCompanyMemberCount} {userCompanyMemberCount === 1 ? 'Member' : 'Members'}
                  </span>
                </div>
              </div>

              <ProgressBar
                value={userCompanyComplianceRate}
                label="Company Dues Compliance Rate"
                sublabel="Based on verified dues payments"
                color="emerald"
              />
            </CardContent>
          </Card>

          {/* HOME CELL CARD */}
          <Card hoverEffect variant="glass" className="md:col-span-1">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-700">
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <CardTitle>Home Cell Chapter</CardTitle>
                  <CardDescription>Regional Governance Network</CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="subtle">{userChapter.shortName}</Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-[11px] text-emerald-700 hover:text-emerald-800 p-1 h-auto font-semibold"
                  onClick={() => setShowChapterModal(true)}
                >
                  Change
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 divide-y divide-slate-200/60">
                {/* Chapter Location */}
                <div className="pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-slate-500 font-medium flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    Chapter Location
                  </span>
                  <span className="font-bold text-slate-900 sm:text-right">{userChapter.location}</span>
                </div>

                {/* Chapter Chairman */}
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-slate-500 font-medium flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    Chapter Chairman
                  </span>
                  <span className="font-bold text-slate-900 sm:text-right">{userChapter.chairman}</span>
                </div>

                {/* Monthly Meetings */}
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-slate-500 font-medium flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    Monthly Meetings
                  </span>
                  <span className="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-lg sm:text-right self-start sm:self-auto text-[11px]">
                    {userChapter.meetingSchedule}
                  </span>
                </div>

                {/* Secretariat */}
                <div className="pt-2.5 space-y-1.5">
                  <span className="text-slate-500 font-medium flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    Secretariat Office
                  </span>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/90 text-[11px] font-medium text-slate-800 leading-relaxed shadow-2xs">
                    {userChapter.secretariat}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  Active Regional Ex-Boys:
                </span>
                <span className="font-bold text-slate-900">{chapterCounts[userChapter.id] ?? 0} Members</span>
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full justify-center text-xs text-emerald-800 border-emerald-200 hover:bg-emerald-50"
                onClick={() => setShowChapterModal(true)}
              >
                Change Chapter / View All Secretariats →
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* DUES STATUS & FINANCIAL VISUALIZATIONS SECTION */}
      {(activeTab === 'all' || activeTab === 'dues') && (
        <div className="space-y-6">

          {/* PAY DUES / GOODWILL DONATION ACTIONS */}
          <Card hoverEffect variant="glass" className="p-5 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-2xl bg-emerald-100 text-emerald-700">
                  <CreditCard className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900">Pay Your 2026 Dues</h3>
                  <p className="text-xs text-slate-500">
                    Outstanding balance:{' '}
                    <span className="font-bold text-slate-900">{formatNaira(duesOutstanding)}</span>{' '}
                    of {formatNaira(ANNUAL_ARREARS_CAP_NGN)} • {formatNaira(MONTHLY_DUES_NGN)} per month
                    {duesStatus.duesPaid && (
                      <span className="ml-2 font-semibold text-emerald-600">• Fully paid for 2026</span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  variant="emerald"
                  icon={<CreditCard className="w-4 h-4" />}
                  disabled={duesStatus.duesPaid}
                  onClick={() => {
                    setPaymentResult(null);
                    setShowDuesModal(true);
                  }}
                >
                  {duesStatus.duesPaid ? 'Dues Paid' : 'Pay Dues'}
                </Button>
                <Button
                  variant="outline"
                  icon={<Gift className="w-4 h-4" />}
                  onClick={() => {
                    setPaymentResult(null);
                    setShowGoodwillModal(true);
                  }}
                >
                  Goodwill Donation
                </Button>
              </div>
            </div>
            {duesStatus.goodwillTotal > 0 && (
              <p className="mt-3 text-[11px] text-slate-500">
                Your total goodwill contributions to date:{' '}
                <span className="font-semibold text-emerald-700">{formatNaira(duesStatus.goodwillTotal)}</span>. Thank you, Ex-Boy.
              </p>
            )}
          </Card>

          {/* FINANCIAL TRANSPARENCY REPORT BANNER */}
          <div className="p-5 rounded-3xl bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white border border-emerald-900/60 shadow-apple-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Brotherhood Financial Transparency
                </span>
              </div>
              <h4 className="text-base font-extrabold text-white">Monthly Accountability Reports</h4>
              <p className="text-xs text-slate-300 max-w-xl">
                Every naira received. Every naira spent. Every balance accounted for. Explore visual income &amp; expenditure breakdowns and the 7-company scorecard.
              </p>
            </div>
            <Link href="/reports">
              <Button variant="emerald" size="sm" icon={<FileText className="w-4 h-4" />}>
                View Reports
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* DUES STATUS CARDS WITH PROGRESS INDICATORS */}
            <Card hoverEffect variant="glass" className="lg:col-span-2">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Image src={cardSvg} alt="Dues Levies" width={20} height={20} className="w-5 h-5 object-contain" />
                  </div>
                  <div>
                    <CardTitle>Membership & Dues Status 2026</CardTitle>
                    <CardDescription>Financial Record & Levies Breakdown</CardDescription>
                  </div>
                </div>
                <Badge variant={duesStatus.duesPaid ? 'emerald' : 'amber'} dot>
                  {duesStatus.duesPaid ? 'Dues Paid' : 'Dues Outstanding'}
                </Badge>
              </CardHeader>

              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase">2026 Dues Outstanding</span>
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-slate-900">{formatNaira(duesOutstanding)}</span>
                      <Badge variant={duesStatus.duesPaid ? 'emerald' : 'amber'} size="sm">
                        {duesStatus.duesPaid ? 'PAID' : 'UNPAID'}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {duesStatus.duesPaid
                        ? 'Settled for 2026'
                        : `${formatNaira(MONTHLY_DUES_NGN)}/month • max ${formatNaira(ANNUAL_ARREARS_CAP_NGN)} per year`}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentResult(null);
                        setShowDuesModal(true);
                      }}
                      className="inline-flex items-center gap-1 pt-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 underline underline-offset-2 cursor-pointer"
                    >
                      {duesStatus.duesPaid ? 'Pay Advance / Make Payment →' : 'Click here to pay dues →'}
                    </button>
                  </div>
                </div>

                {/* Progress Indicator */}
                <div className="p-5 rounded-3xl bg-emerald-50/60 border border-emerald-200/60 space-y-3">
                  <ProgressBar
                    value={
                      duesStatus.duesPaid
                        ? 100
                        : Math.min(
                          100,
                          Math.round((duesStatus.duesPaidAmount / ANNUAL_ARREARS_CAP_NGN) * 100)
                        )
                    }
                    label="2026 Personal Financial Compliance"
                    sublabel={
                      duesStatus.duesPaid
                        ? 'Your 2026 dues are fully settled. Thank you for keeping the brotherhood strong.'
                        : `You have paid ${formatNaira(duesStatus.duesPaidAmount)} of ${formatNaira(ANNUAL_ARREARS_CAP_NGN)}. ${formatNaira(duesOutstanding)} outstanding.`
                    }
                    color="emerald"
                    height="lg"
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Dues are {formatNaira(MONTHLY_DUES_NGN)} monthly and are counted from November 2026 (earlier months are
                      waived). Settling the full year in one payment costs{' '}
                      <span className="font-semibold text-emerald-700">{formatNaira(ANNUAL_DISCOUNT_NGN)}</span> instead of{' '}
                      {formatNaira(ANNUAL_ARREARS_CAP_NGN)} — a saving of{' '}
                      {formatNaira(ANNUAL_ARREARS_CAP_NGN - ANNUAL_DISCOUNT_NGN)}.
                    </p>
                    <Button
                      variant="emerald"
                      size="sm"
                      className="shrink-0"
                      icon={<CreditCard className="w-4 h-4" />}
                      onClick={() => {
                        setPaymentResult(null);
                        setShowDuesModal(true);
                      }}
                    >
                      {duesStatus.duesPaid ? 'Make a Dues Payment' : 'Pay Dues Now'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* NATIONAL SET DUES METRICS VISUALIZATION */}
            <Card hoverEffect variant="glass">
              <CardHeader>
                <div>
                  <CardTitle>National Treasury Overview</CardTitle>
                  <CardDescription>2026 Set Dues Collection Target</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="text-center p-4 rounded-3xl bg-gradient-to-b from-emerald-50 to-white border border-emerald-100">
                  <span className="text-xs font-semibold text-slate-500 uppercase">Total Collected</span>
                  <h3 className="text-3xl font-extrabold text-emerald-700 tracking-tight">
                    {treasuryMetrics.totalDuesCollected > 0
                      ? `₦${(treasuryMetrics.totalDuesCollected / 1_000_000).toFixed(1)}M`
                      : '₦0.00'}
                  </h3>
                  <span className="text-xs text-slate-500 font-medium">
                    {treasuryMetrics.targetDues > 0
                      ? `Target: ₦${(treasuryMetrics.targetDues / 1_000_000).toFixed(1)}M (${treasuryMetrics.complianceRate}%)`
                      : '2026 Collection Cycle Active'}
                  </span>
                </div>

                <ProgressBar
                  value={treasuryMetrics.complianceRate}
                  label="Class Dues Participation"
                  sublabel={`${treasuryMetrics.complianceRate}% of verified Ex-Boys have completed 2026 dues`}
                  color="emerald"
                />

                <div className="pt-2 text-xs text-slate-500 flex items-center justify-between border-t border-slate-100">
                  <span>Audited Treasury Account</span>
                  <span className="font-semibold text-slate-800">Union Bank</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* WELFARE MODULE */}
      {(activeTab === 'all' || activeTab === 'welfare') && (
        <div className="grid grid-cols-1 gap-6">

          {/* WELFARE SCHEME CARD & DISBURSEMENT HISTORY */}
          <Card hoverEffect variant="glass">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-2xl bg-rose-100 text-rose-700">
                  <Heart className="w-5 h-5" />
                </div>
                <div>
                  <CardTitle>Welfare Scheme & Grants</CardTitle>
                  <CardDescription>Brotherhood Assistance Fund</CardDescription>
                </div>
              </div>
              <Button variant="emerald" size="sm" onClick={() => setShowWelfareModal(true)} icon={<PlusCircle className="w-4 h-4" />}>
                File Claim
              </Button>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-900 text-white flex items-center justify-between shadow-apple-glow">
                <div>
                  <span className="text-xs text-emerald-200 font-medium">Welfare Fund Reserve</span>
                  <h4 className="text-2xl font-bold">₦0</h4>
                </div>
                <Badge variant="outline" className="bg-white/20 text-white border-white/30">
                  Fund Opens Soon
                </Badge>
              </div>

              <div className="space-y-2">
                <h5 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Your Recent Claims</h5>
                {welfareClaims.length === 0 && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
                    <p className="text-xs text-slate-400">No welfare claims filed yet. Claims you file will appear here once the scheme commences.</p>
                  </div>
                )}
                {welfareClaims.map((claim) => (
                  <div key={claim.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{claim.type} Assistance</span>
                        <Badge
                          variant={claim.status === 'Disbursed' ? 'emerald' : claim.status === 'Approved' ? 'blue' : 'amber'}
                          size="sm"
                        >
                          {claim.status}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500">{claim.description}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-900">₦{claim.amountRequested.toLocaleString()}</span>
                      <p className="text-[10px] text-slate-400">{claim.dateFiled}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* EVENTS & ANNOUNCEMENTS SECTION */}
      {activeTab === 'all' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* UPCOMING EVENTS CARD */}
          <Card hoverEffect variant="glass" className="lg:col-span-2">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-700">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <CardTitle>Upcoming Set Events & Weddings</CardTitle>
                  <CardDescription>Wedding invitations from our set brothers</CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {upcomingEvents.length === 0 && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
                  <p className="text-xs text-slate-400">No upcoming events at the moment.</p>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {upcomingEvents.map((wedding) => (
                  <div key={wedding.id} className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-apple-sm space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <Badge variant="emerald" size="sm">Wedding</Badge>
                        <span className="text-[11px] font-medium text-emerald-700 text-right">{formatWeddingDate(wedding.isoDate)}</span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 leading-snug">{wedding.couple}</h4>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500">Ex-Boys are invited</span>
                      <Link href="/events">
                        <Button variant="emerald" size="sm">
                          View Invitation
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* LATEST ANNOUNCEMENTS & NOTIFICATIONS */}
          <Card hoverEffect variant="glass">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-700">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <CardTitle>Notifications & Alerts</CardTitle>
                  <CardDescription>{unreadNotificationsCount} Unread Alerts</CardDescription>
                </div>
              </div>
              <button onClick={markAllRead} className="text-xs text-emerald-700 font-semibold hover:underline">
                Mark Read
              </button>
            </CardHeader>

            <CardContent className="space-y-3">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-3.5 rounded-2xl border transition-colors ${!notif.isRead ? 'bg-emerald-50/80 border-emerald-200' : 'bg-slate-50/60 border-slate-100'
                    }`}
                >
                  <div className="flex items-start justify-between">
                    <h5 className="text-xs font-bold text-slate-900">{notif.title}</h5>
                    <span className="text-[10px] text-slate-400">{notif.timestamp}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{notif.message}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* PAY DUES MODAL (Paystack) */}
      {showDuesModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md glass-panel rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl border border-white">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-800">
                  <CreditCard className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Pay Your 2026 Dues</h3>
                  <p className="text-xs text-slate-500">
                    {formatNaira(MONTHLY_DUES_NGN)} monthly &middot; {formatNaira(ANNUAL_DISCOUNT_NGN)} for the full year
                  </p>
                </div>
              </div>
              <button onClick={() => setShowDuesModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 rounded-3xl bg-gradient-to-b from-emerald-50 to-white border border-emerald-100 text-center space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase">Amount Owed</span>
              <h3 className="text-3xl font-extrabold text-emerald-700 tracking-tight">
                {formatNaira(duesOutstanding)}
              </h3>
              <p className="text-xs text-slate-500">
                Arrears build up at {formatNaira(MONTHLY_DUES_NGN)} a month, capped at{' '}
                {formatNaira(ANNUAL_ARREARS_CAP_NGN)} a year. Counting starts November 2026 — earlier months are waived.
              </p>
            </div>

            <ul className="space-y-2 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Full voting rights in set elections
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Access to member directory &amp; welfare support
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Receipt recorded against {profile.nmsNo}
              </li>
            </ul>

            {!isPaystackConfigured() && (
              <p className="text-[11px] rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3">
                Paystack has not been configured yet. Payments will be enabled once the administrator adds the
                gateway API keys.
              </p>
            )}

            {(paymentResult?.scope === 'dues-monthly' || paymentResult?.scope === 'dues-annual') && (
              <p
                className={`text-xs rounded-2xl px-4 py-3 border ${paymentResult.status === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
              >
                {paymentResult.message}
              </p>
            )}

            <div className="flex flex-col gap-3 pt-1">
              <Button
                variant="emerald"
                className="w-full justify-center"
                disabled={paymentBusy !== null}
                icon={
                  paymentBusy === 'dues-annual' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4" />
                  )
                }
                onClick={() => startPaystackPayment('dues-annual', ANNUAL_DISCOUNT_NGN)}
              >
                {paymentBusy === 'dues-annual'
                  ? 'Processing…'
                  : `Pay ${formatNaira(ANNUAL_DISCOUNT_NGN)} — full year`}
              </Button>
              <Button
                variant="outline"
                className="w-full justify-center"
                disabled={paymentBusy !== null}
                icon={
                  paymentBusy === 'dues-monthly' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4" />
                  )
                }
                onClick={() => startPaystackPayment('dues-monthly', MONTHLY_DUES_NGN)}
              >
                {paymentBusy === 'dues-monthly'
                  ? 'Processing…'
                  : `Pay ${formatNaira(MONTHLY_DUES_NGN)} — this month`}
              </Button>
              <Button variant="ghost" className="w-full justify-center" onClick={() => setShowDuesModal(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* GOODWILL DONATION MODAL (Paystack) */}
      {showGoodwillModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md glass-panel rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl border border-white">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-rose-100 text-rose-700">
                  <Gift className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Goodwill Donation</h3>
                  <p className="text-xs text-slate-500">Voluntary contribution to the brotherhood</p>
                </div>
              </div>
              <button onClick={() => setShowGoodwillModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Support the welfare fund, reunion projects and brotherhood initiatives. Enter any amount you wish to
              give — every naira counts.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Donation Amount (NGN)</label>
              <input
                type="number"
                min={100}
                placeholder="e.g. 5000"
                value={goodwillAmount}
                onChange={(e) => setGoodwillAmount(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-white border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <div className="flex flex-wrap gap-2 mt-3">
                {[1000, 5000, 10000, 50000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setGoodwillAmount(String(amt))}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${Number(goodwillAmount) === amt
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                  >
                    {formatNaira(amt)}
                  </button>
                ))}
              </div>
            </div>

            {duesStatus.goodwillTotal > 0 && (
              <p className="text-[11px] text-slate-500">
                You have generously given{' '}
                <span className="font-semibold text-emerald-700">{formatNaira(duesStatus.goodwillTotal)}</span> so
                far. Thank you!
              </p>
            )}

            {!isPaystackConfigured() && (
              <p className="text-[11px] rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3">
                Paystack has not been configured yet. Donations will be enabled once the administrator adds the
                gateway API keys.
              </p>
            )}

            {paymentResult?.scope === 'goodwill' && (
              <p
                className={`text-xs rounded-2xl px-4 py-3 border ${paymentResult.status === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
              >
                {paymentResult.message}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Button variant="ghost" className="sm:flex-1" onClick={() => setShowGoodwillModal(false)}>
                Close
              </Button>
              <Button
                variant="emerald"
                className="sm:flex-1"
                disabled={paymentBusy === 'goodwill' || !goodwillAmount}
                icon={
                  paymentBusy === 'goodwill' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Gift className="w-4 h-4" />
                  )
                }
                onClick={() => startPaystackPayment('goodwill', Number(goodwillAmount))}
              >
                {paymentBusy === 'goodwill'
                  ? 'Processing…'
                  : `Donate${goodwillAmount ? ` ${formatNaira(Number(goodwillAmount))}` : ''}`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* WELFARE REQUEST MODAL */}
      {showWelfareModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-lg glass-panel rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl border border-white">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-800">
                  <Heart className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Request Welfare Aid</h3>
                  <p className="text-xs text-slate-500">NMS 08 Brotherhood Welfare Scheme</p>
                </div>
              </div>
              <button onClick={() => setShowWelfareModal(false)} className="text-slate-400 hover:text-slate-700">
                ✕
              </button>
            </div>

            <form onSubmit={handleWelfareSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Claim Category</label>
                <select
                  value={welfareForm.type}
                  onChange={(e) => setWelfareForm({ ...welfareForm, type: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                >
                  <option value="Medical">Medical Assistance Grant</option>
                  <option value="Bereavement">Bereavement Support Fund</option>
                  <option value="Emergency">Emergency Financial Relief</option>
                  <option value="Celebration">Celebration Grant (Wedding/Birth)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Amount Requested (NGN)</label>
                <input
                  type="number"
                  placeholder="e.g. 250000"
                  value={welfareForm.amount}
                  onChange={(e) => setWelfareForm({ ...welfareForm, amount: e.target.value })}
                  required
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Brief Description / Reason</label>
                <textarea
                  rows={3}
                  placeholder="Provide brief details for the welfare committee..."
                  value={welfareForm.description}
                  onChange={(e) => setWelfareForm({ ...welfareForm, description: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200">
                <Button type="button" variant="ghost" onClick={() => setShowWelfareModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="emerald">
                  Submit Claim
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SEEKING EMPLOYMENT MODAL */}
      {showEmploymentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-xl max-h-[92vh] flex flex-col glass-panel rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl border border-white">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-amber-100 text-amber-800 shadow-apple-sm flex items-center justify-center">
                  <Briefcase className="w-6 h-6 text-amber-700" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Seeking Employment Support</h3>
                  <p className="text-xs text-slate-500">NMS 08 Brotherhood Career & Job Placement Desk</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEmploymentModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Member identification badge */}
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900">{profile.name}</span>
                <span className="font-mono text-slate-500 font-semibold">{profile.nmsNo}</span>
              </div>
              <Badge variant="subtle" size="sm">{profile.company}</Badge>
            </div>

            {/* If skills or industry are not filled yet on the profile */}
            {(!profile.industry?.trim() || !profile.skills?.trim()) && (
              <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-300 text-amber-950 flex items-start gap-2.5 text-xs shrink-0">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-amber-900">Career Information Required</p>
                  <p className="text-amber-800 text-[11px] mt-0.5">
                    Your profile does not yet have your Industry and Skills specified. Please fill them in below so the Executive Secretariat and alumni network can match you with relevant opportunities.
                  </p>
                </div>
              </div>
            )}

            {employmentResult && (
              <div
                className={`p-3.5 rounded-2xl border text-xs font-medium shrink-0 ${employmentResult.tone === 'ok'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900'
                  }`}
              >
                {employmentResult.message}
              </div>
            )}

            <form onSubmit={handleEmploymentSubmit} className="overflow-y-auto space-y-4 pr-1 max-h-[58vh]">
              {/* Industry Sector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Industry / Career Sector <span className="text-amber-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Information Technology, Oil & Gas, Banking & Finance, Defense, Construction..."
                  value={employmentForm.industry}
                  onChange={(e) => setEmploymentForm({ ...employmentForm, industry: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              {/* Key Skills */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Key Skills & Competencies <span className="text-amber-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Project Management, Software Development, Financial Analysis, Supply Chain..."
                  value={employmentForm.skills}
                  onChange={(e) => setEmploymentForm({ ...employmentForm, skills: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              {/* Type of jobs interested in */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Describe the Type of Jobs or Roles You Are Interested In <span className="text-amber-600">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Describe your ideal roles, target job titles, seniority level, specific areas of interest, or relevant experience (e.g. Seeking Project Lead or IT Operations roles in Lagos or remote; 5+ years experience in telecommunications...)"
                  value={employmentForm.jobInterest}
                  onChange={(e) => setEmploymentForm({ ...employmentForm, jobInterest: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-amber-500 outline-none resize-none leading-relaxed"
                />
              </div>

              {/* Preferred Location */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Preferred Work Location / Arrangement
                </label>
                <input
                  type="text"
                  placeholder="e.g. Lagos, Abuja, Remote, Open to Relocation..."
                  value={employmentForm.preferredLocation}
                  onChange={(e) => setEmploymentForm({ ...employmentForm, preferredLocation: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowEmploymentModal(false)}
                  disabled={employmentSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="emerald"
                  disabled={employmentSubmitting}
                  icon={<Briefcase className="w-4 h-4" />}
                >
                  {employmentSubmitting ? 'Submitting Request...' : 'Submit Employment Request'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* HOME CELL CHAPTER SELECTION MODAL */}
      {showChapterModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col glass-panel rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl border border-white">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-800">
                  <Globe className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Select Your Home Cell Chapter</h3>
                  <p className="text-xs text-slate-500">Connect with fellow Ex-Boys in your regional jurisdiction</p>
                </div>
              </div>
              <button
                onClick={() => setShowChapterModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-xl hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 shrink-0">
              Your Home Cell chapter determines your monthly fellowship, welfare coordination, and regional delegation votes.
            </p>

            <div className="overflow-y-auto space-y-3.5 pr-1 max-h-[55vh]">
              {CHAPTERS_LIST.map((chap) => {
                const isSelected = userChapter.id === chap.id || profile.homeCell === chap.name;
                return (
                  <div
                    key={chap.id}
                    onClick={() => handleUpdateChapter(chap.name)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col gap-3 ${isSelected
                        ? 'bg-emerald-50/90 border-emerald-500 shadow-apple-sm ring-1 ring-emerald-500'
                        : 'bg-white border-slate-200/90 hover:border-emerald-300 hover:bg-slate-50/50'
                      }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/60 pb-2.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-slate-900">{chap.name}</span>
                        <Badge variant="subtle" size="sm">{chap.shortName}</Badge>
                        {isSelected && (
                          <Badge variant="emerald" size="sm">
                            CURRENT CHAPTER
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-semibold text-slate-500">{chapterCounts[chap.id] ?? 0} Ex-Boys</span>
                        <Button
                          variant={isSelected ? 'emerald' : 'outline'}
                          size="sm"
                          className="text-xs pointer-events-none"
                        >
                          {isSelected ? 'Active Chapter' : 'Select Chapter'}
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {/* Chairman */}
                      <div className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-200/70 space-y-0.5">
                        <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-500" />
                          Chapter Chairman
                        </span>
                        <span className="font-bold text-slate-900 block">{chap.chairman}</span>
                      </div>

                      {/* Monthly Meetings */}
                      <div className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-200/70 space-y-0.5">
                        <span className="text-[10px] uppercase font-bold text-emerald-700 flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-emerald-600" />
                          Monthly Meetings
                        </span>
                        <span className="font-semibold text-emerald-800 block">{chap.meetingSchedule}</span>
                      </div>

                      {/* Secretariat Office */}
                      <div className="sm:col-span-2 p-2.5 rounded-xl bg-slate-50/90 border border-slate-200/70 space-y-0.5">
                        <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                          <Building className="w-3 h-3 text-slate-500" />
                          Secretariat Office
                        </span>
                        <span className="font-medium text-slate-700 block text-[11px] leading-relaxed">
                          {chap.secretariat}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end shrink-0">
              <Button variant="ghost" onClick={() => setShowChapterModal(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MILITARY COMPANY AFFILIATION SELECTION MODAL */}
      {showCompanyModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col glass-panel rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl border border-white">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <Image src={tankSvg} alt="Company Tank" width={24} height={24} className="w-6 h-6 object-contain" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Select Your Military Company</h3>
                  <p className="text-xs text-slate-500">Update your school company affiliation and battalion unit</p>
                </div>
              </div>
              <button
                onClick={() => setShowCompanyModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-xl hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 shrink-0">
              Your military company determines your inter-company drill standing, sports roster, company dues tracking, and cadet company identity.
            </p>

            <div className="overflow-y-auto space-y-3 pr-1 max-h-[50vh]">
              {COMPANIES_LIST.map((comp) => {
                const isSelected =
                  profile.company.toLowerCase().includes(comp.name.toLowerCase().split(' ')[0]) ||
                  profile.company.toLowerCase().includes(comp.id.toLowerCase());
                return (
                  <div
                    key={comp.id}
                    onClick={() => handleUpdateCompany(comp.name)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isSelected
                        ? 'bg-emerald-50/90 border-emerald-500 shadow-apple-sm ring-1 ring-emerald-500'
                        : 'bg-white border-slate-200/90 hover:border-emerald-300 hover:bg-slate-50/50'
                      }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{comp.name}</span>
                        <Badge variant="subtle" size="sm">{comp.code}</Badge>
                        {isSelected && (
                          <Badge variant="emerald" size="sm">
                            CURRENT
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 italic">
                        "{comp.motto}"
                      </p>
                      <p className="text-[11px] text-slate-700 font-medium">
                        Rep: <strong>{comp.representative || comp.commander}</strong>{comp.secondInCommand ? ` • 2IC: ${comp.secondInCommand}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                      <span className="text-xs font-semibold text-slate-500">
                        {companyCounts[comp.id] ?? 0} {(companyCounts[comp.id] ?? 0) === 1 ? 'Ex-Boy' : 'Ex-Boys'}
                      </span>
                      <Button
                        variant={isSelected ? 'emerald' : 'outline'}
                        size="sm"
                        className="text-xs"
                      >
                        {isSelected ? 'Active Company' : 'Select'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end shrink-0">
              <Button variant="ghost" onClick={() => setShowCompanyModal(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PROFILE PARTICULARS MODAL */}
      {showEditProfileModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col glass-panel rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl border border-white">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-100 text-emerald-800">
                  <Edit2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Edit Member Particulars</h3>
                  <p className="text-xs text-slate-500">Update your contact details, career profile, and emergency contacts</p>
                </div>
              </div>
              <button
                onClick={() => setShowEditProfileModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-xl hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="overflow-y-auto space-y-4 pr-1 max-h-[60vh]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Legal Name / Display Name <span className="text-emerald-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={profileEditForm.fullName}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, fullName: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. John Doe"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Update the official spelling of your name across your portal, directory profile, receipts, and membership records.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Military Company Affiliation <span className="text-emerald-700">*</span>
                  </label>
                  <select
                    value={profileEditForm.company}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, company: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    {COMPANIES_LIST.map((comp) => (
                      <option key={comp.id} value={comp.name}>
                        {comp.name} ({comp.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Home Cell Chapter <span className="text-emerald-700">*</span>
                  </label>
                  <select
                    value={profileEditForm.homeCell}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, homeCell: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    {CHAPTERS_LIST.map((chap) => (
                      <option key={chap.id} value={chap.name}>
                        {chap.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Rank / Appointment as Boy Soldier</label>
                  <input
                    type="text"
                    value={profileEditForm.rankAppointment}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, rankAppointment: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. B/Sgt, Company Senior, Boy Soldier"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Set Appointment</label>
                  <input
                    type="text"
                    value={profileEditForm.setAppointment}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, setAppointment: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. Assistant Set PRO, Welfare Officer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={profileEditForm.dob}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, dob: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">State of Origin</label>
                  <input
                    type="text"
                    value={profileEditForm.stateOfOrigin}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, stateOfOrigin: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. Plateau, Lagos, Anambra"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone / WhatsApp Number</label>
                  <input
                    type="text"
                    value={profileEditForm.phone}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, phone: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="+234 800 000 0000"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">State of Residence</label>
                  <input
                    type="text"
                    value={profileEditForm.stateOfResidence}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, stateOfResidence: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. Abuja, Lagos, Rivers, UK"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Residential Address</label>
                  <input
                    type="text"
                    value={profileEditForm.address}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, address: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="Residential address"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Marital Status</label>
                  <select
                    value={profileEditForm.maritalStatus}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, maritalStatus: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Blood Group</label>
                  <select
                    value={profileEditForm.bloodGroup}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, bloodGroup: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="">Select blood group</option>
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Unknown'].map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Genotype</label>
                  <select
                    value={profileEditForm.genotype}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, genotype: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                  >
                    <option value="">Select genotype</option>
                    {['AA', 'AS', 'SS', 'AC', 'Unknown'].map((gt) => (
                      <option key={gt} value={gt}>{gt}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Occupation</label>
                  <input
                    type="text"
                    value={profileEditForm.occupation}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, occupation: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. Software Engineer, Pilot, Legal Counsel"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Industry Sector</label>
                  <input
                    type="text"
                    value={profileEditForm.industry}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, industry: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. Information Technology, Energy, Defense"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business / Employer</label>
                  <input
                    type="text"
                    value={profileEditForm.business}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, business: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. Company Name or Self-Employed"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Professional Qualifications</label>
                  <input
                    type="text"
                    value={profileEditForm.professionalQualifications}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, professionalQualifications: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. B.Sc, MBA, PMP, BL, COREN"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Key Skills & Competencies</label>
                  <input
                    type="text"
                    value={profileEditForm.skills}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, skills: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. Strategy, Project Management, Leadership"
                  />
                </div>

                <div className="sm:col-span-2 border-t border-slate-100 pt-3">
                  <h4 className="text-xs font-bold text-slate-900 mb-2">Emergency Next of Kin Details</h4>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Next of Kin Full Name</label>
                  <input
                    type="text"
                    value={profileEditForm.nextOfKin}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, nextOfKin: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="Full name"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Relationship</label>
                  <input
                    type="text"
                    value={profileEditForm.relationship}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, relationship: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="e.g. Spouse, Brother, Mother"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Next of Kin Phone</label>
                  <input
                    type="text"
                    value={profileEditForm.nextOfKinPhone}
                    onChange={(e) => setProfileEditForm({ ...profileEditForm, nextOfKinPhone: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    placeholder="+234 800 000 0000"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
                <Button type="button" variant="ghost" onClick={() => setShowEditProfileModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="emerald" disabled={editProfileSaving}>
                  {editProfileSaving ? 'Saving Changes...' : 'Save Particulars'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}


    </div>
  );
}
