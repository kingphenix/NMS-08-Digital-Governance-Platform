'use client';

import React, { useEffect, useState } from 'react';

export function WelfareReserveStat() {
  const [amount, setAmount] = useState<number>(0);

  useEffect(() => {
    let active = true;
    fetch('/api/welfare-reserve', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.ok && typeof data.amount === 'number') {
          setAmount(Math.max(0, data.amount));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const formatted = `₦${Math.round(amount).toLocaleString('en-NG')}`;

  return (
    <div>
      <span className="font-extrabold text-lg text-emerald-700 block">{formatted}</span>
      <span className="text-slate-500 font-medium">Welfare Reserve</span>
    </div>
  );
}
