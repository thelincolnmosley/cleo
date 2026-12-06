export const MOBILE_BREAKPOINT_PX = 767;
export const MOBILE_MEDIA_QUERY = `(max-width: ${MOBILE_BREAKPOINT_PX}px)`;

const MOBILE_USER_AGENT_RE =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i;

export interface MobileClientInfo {
  isMobile: boolean;
  isTouch: boolean;
}

export function isMobileUserAgent(
  userAgent: string,
  secChUaMobile?: string | null,
): boolean {
  if (secChUaMobile === "?1") {
    return true;
  }
  return MOBILE_USER_AGENT_RE.test(userAgent);
}

export function detectMobileClient(): MobileClientInfo {
  if (typeof window === "undefined") {
    return { isMobile: false, isTouch: false };
  }

  const nav = window.navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  };

  const hasCoarsePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const isTouch = hasCoarsePointer || (nav.maxTouchPoints ?? 0) > 0;

  const isNarrowViewport =
    typeof window.matchMedia === "function" &&
    window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  const isMobile =
    isNarrowViewport ||
    nav.userAgentData?.mobile === true ||
    isMobileUserAgent(nav.userAgent ?? "");

  return { isMobile, isTouch };
}

// Inline pre-hydration detector matching the exact rules above so CSS/DOM
// attributes reflect mobile and touch clients before React mounts.
export const MOBILE_CLIENT_INIT_SCRIPT = `try{var d=document.documentElement,n=navigator,m=window.matchMedia,t=(typeof m==="function"&&m("(pointer: coarse)").matches)||(n.maxTouchPoints||0)>0,b=(typeof m==="function"&&m("${MOBILE_MEDIA_QUERY}").matches)||(n.userAgentData&&n.userAgentData.mobile===true)||${MOBILE_USER_AGENT_RE.toString()}.test(n.userAgent||"");d.dataset.client=b?"mobile":"desktop";d.dataset.touch=t?"true":"false";}catch{}`;
