import Link from 'next/link'
import React from 'react'

function page() {
  return (
    <div className="w-screen h-screen flex items-center justify-center gap-4 bg-zinc-50 font-sans dark:bg-white pb-8 px-8">
        <Link href={"/profiles/newaj"} className='bg-blue-500 text-2xl p-4 rounded-2xl hover:bg-blue-600'>Newaj</Link>
        <Link href={"/profiles/irfan"} className='bg-blue-500 text-2xl p-4 rounded-2xl hover:bg-blue-600'>Irfan</Link>
        <Link href={"/profiles/rakibul"} className='bg-blue-500 text-2xl p-4 rounded-2xl hover:bg-blue-600'>Rakibul</Link>
      
    </div>
  )
}

export default page
