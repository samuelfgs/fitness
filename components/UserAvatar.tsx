"use client";

import React, { useState, useRef, useEffect } from "react";
import { LogOut, User } from "lucide-react";
import { signOut } from "@/app/actions/auth";
import Link from "next/link";

interface UserAvatarProps {
  userAvatar?: string | null;
  userName?: string;
}

export function UserAvatar({ userAvatar, userName = "A" }: UserAvatarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const initial = (userName.trim()[0] || "A").toUpperCase();
  const showImage = Boolean(userAvatar) && !imgFailed;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        aria-label="Menu do usuário"
        onClick={() => setIsOpen(!isOpen)}
        className="h-12 w-12 bg-card rounded-2xl shadow-sm border border-border flex items-center justify-center overflow-hidden active:scale-95 transition-all"
      >
        {showImage ? (
          <img
            src={userAvatar!}
            alt="Avatar"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-lg font-black text-emerald-400">{initial}</span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-card border border-border rounded-2xl shadow-xl z-[100] overflow-hidden animate-in fade-in zoom-in duration-200">
          <div className="p-2 space-y-1">
            <Link
              href="/profile"
              onClick={() => setIsOpen(false)}
              className="w-full flex items-center space-x-3 px-4 py-3 text-sm font-bold text-foreground hover:bg-accent rounded-xl transition-colors"
            >
              <User size={18} />
              <span>Meu Perfil</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                signOut();
              }}
              className="w-full flex items-center space-x-3 px-4 py-3 text-sm font-bold text-red-400 hover:bg-destructive/15 rounded-xl transition-colors"
            >
              <LogOut size={18} />
              <span>Sair</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
