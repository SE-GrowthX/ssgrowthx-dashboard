import Link from 'next/link'
import React from 'react'

function page() {
  return (
    <div className='p-6 bg-zinc-50 text-black dark:bg-white dark:text-black'>
        <Link href={"/profiles"} className='bg-blue-500 text-2xl m-5 p-4 rounded-2xl text-white hover:bg-blue-600'>Back</Link>
      this is irfan profile page
    </div>
  )
}

export default page
