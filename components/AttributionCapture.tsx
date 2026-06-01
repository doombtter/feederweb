'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { captureAttribution } from '@/lib/attribution';

// 랜딩 진입 시 testy 어트리뷰션(utm·test·type)을 localStorage/쿠키에 저장.
// 렌더 출력이 없는 부수효과 전용 컴포넌트.
export function AttributionCapture() {
  const searchParams = useSearchParams();

  useEffect(() => {
    captureAttribution(searchParams);
  }, [searchParams]);

  return null;
}
