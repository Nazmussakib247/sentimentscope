import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Loader2, Upload, Trash2, User as UserIcon, Save, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { z } from "zod";
import { toast } from "sonner";
import { useAuth, getInitials } from "@/hooks/useAuth";
import { profileSchema, passwordChangeSchema } from "@/lib/auth-schemas";
import { useNavigate } from "react-router-dom";

const MAX_AVATAR_BYTES = 1.5 * 1024 * 1024; // 1.5 MB

export default function Profile() {
  const { user, updateProfile, changePassword, logout } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [avatar, setAvatar] = useState(user?.avatar ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [changingPw, setChangingPw] = useState(false);

  if (!user) {
    return (
      <div className="space-y-4">
        <h1 className="page-header">Profile</h1>
        <p className="page-subtitle">You need to sign in to view your profile.</p>
        <Button onClick={() => navigate("/login")} className="gradient-primary text-primary-foreground text-sm">
          Go to Login
        </Button>
      </div>
    );
  }

  const dirty =
    name !== user.name || email !== user.email || (bio || "") !== (user.bio || "") || avatar !== user.avatar;

  const handleAvatar = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Image must be smaller than 1.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAvatar(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => toast.error("Could not read that image.");
    reader.readAsDataURL(file);
  };

  const onAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleAvatar(f);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSaving(true);
    try {
      const data = profileSchema.parse({ name, email, bio });
      await updateProfile({ name: data.name, email: data.email, bio: data.bio || "", avatar });
      toast.success("Profile updated");
    } catch (err) {
      if (err instanceof z.ZodError) {
        const next: Record<string, string> = {};
        err.issues.forEach((i) => {
          const k = i.path[0] as string;
          if (k && !next[k]) next[k] = i.message;
        });
        setErrors(next);
      } else {
        toast.error(err instanceof Error ? err.message : "Could not save profile.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErrors({});
    setChangingPw(true);
    try {
      const data = passwordChangeSchema.parse({
        currentPassword: currentPw,
        newPassword: newPw,
        confirmPassword: confirmPw,
      });
      await changePassword(data.currentPassword, data.newPassword);
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      toast.success("Password changed");
    } catch (err) {
      if (err instanceof z.ZodError) {
        const next: Record<string, string> = {};
        err.issues.forEach((i) => {
          const k = i.path[0] as string;
          if (k && !next[k]) next[k] = i.message;
        });
        setPwErrors(next);
      } else {
        const msg = err instanceof Error ? err.message : "Could not change password.";
        setPwErrors({ form: msg });
        toast.error(msg);
      }
    } finally {
      setChangingPw(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.success("Signed out");
    navigate("/login");
  };

  const inputClass = (k: string) =>
    `w-full h-9 rounded-lg bg-secondary border px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 ${
      errors[k] || pwErrors[k] ? "border-destructive" : "border-transparent"
    }`;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-header">Profile</h1>
          <p className="page-subtitle">Manage your account details and preferences</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleLogout} className="text-xs">
          Sign Out
        </Button>
      </div>

      <motion.form
        onSubmit={handleSave}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="stat-card space-y-5"
        noValidate
      >
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <UserIcon className="h-4 w-4 text-primary" /> Account Details
        </h3>

        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-accent/20 flex items-center justify-center overflow-hidden shrink-0">
            {avatar ? (
              <img src={avatar} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              <span className="text-base font-semibold text-accent">{getInitials(name || user.name)}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={onAvatarChange}
              className="hidden"
            />
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} className="text-xs gap-1.5">
              <Upload className="h-3.5 w-3.5" /> Upload
            </Button>
            {avatar && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAvatar("")}
                className="text-xs gap-1.5 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </Button>
            )}
            <p className="w-full text-[11px] text-muted-foreground">PNG or JPG, up to 1.5 MB.</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Full Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={inputClass("name")} />
            {errors.name && <p className="text-[11px] text-destructive mt-1">{errors.name}</p>}
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} className={inputClass("email")} />
            {errors.email && <p className="text-[11px] text-destructive mt-1">{errors.email}</p>}
          </div>
        </div>

        <div>
          <label className="text-xs text-muted-foreground mb-1.5 block">Bio</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={280}
            rows={3}
            placeholder="A short description about you..."
            className={`${inputClass("bio")} h-auto py-2 resize-none`}
          />
          <div className="flex items-center justify-between mt-1">
            {errors.bio ? (
              <p className="text-[11px] text-destructive">{errors.bio}</p>
            ) : (
              <span />
            )}
            <p className="text-[11px] text-muted-foreground">{bio.length}/280</p>
          </div>
        </div>

        <div className="flex items-center justify-end">
          <Button
            type="submit"
            disabled={!dirty || saving}
            className="gradient-primary text-primary-foreground text-sm gap-2"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Changes
          </Button>
        </div>
      </motion.form>

      <motion.form
        onSubmit={handlePassword}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="stat-card space-y-4"
        noValidate
      >
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" /> Change Password
        </h3>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Current</label>
            <input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className={inputClass("currentPassword")} autoComplete="current-password" />
            {pwErrors.currentPassword && <p className="text-[11px] text-destructive mt-1">{pwErrors.currentPassword}</p>}
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">New</label>
            <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className={inputClass("newPassword")} autoComplete="new-password" />
            {pwErrors.newPassword && <p className="text-[11px] text-destructive mt-1">{pwErrors.newPassword}</p>}
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Confirm</label>
            <input type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className={inputClass("confirmPassword")} autoComplete="new-password" />
            {pwErrors.confirmPassword && <p className="text-[11px] text-destructive mt-1">{pwErrors.confirmPassword}</p>}
          </div>
        </div>

        {pwErrors.form && (
          <p className="text-[11px] text-destructive p-2 rounded-lg bg-destructive/10 border border-destructive/30">
            {pwErrors.form}
          </p>
        )}

        <div className="flex items-center justify-end">
          <Button
            type="submit"
            disabled={changingPw || !currentPw || !newPw || !confirmPw}
            variant="outline"
            className="text-sm gap-2"
          >
            {changingPw && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Update Password
          </Button>
        </div>
      </motion.form>
    </div>
  );
}
