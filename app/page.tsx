"use client";
import Image from "next/image";
import { useState } from "react";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState("");
  const [modal, setmodal] = useState(false);


  const handleSubmit = async(e:any) =>{
    
    e.preventDefault();
    // setLoading(true);
    
    // setMessage("hello");
    // console.log("Message:", message);
    const formData = new FormData(e.target);
    const profile = formData.get("profile");
    const proposal = formData.get("proposal");
    

     try {
      setLoading(true);
      setReply("");

      const response = await fetch("/api", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ profile, proposal }),
      });

      const data = await response.json();

      console.log("API Response:", data);

      if(response.ok){
        setmodal(true);
        setReply(data.reply);

      }

      if (!response.ok) {
        throw new Error(data.error || "API request failed");
      }

      // setReply(data.reply);
    } catch (error) {
      console.error(error);
      setReply("Something went wrong!");
    } finally {
      setLoading(false);
    }


  }


  return (
    <>
    {
      !modal ? 
       <div className="w-screen h-screen flex flex-col items-center justify-center bg-zinc-50 font-sans dark:bg-white pb-8 px-8">
       <Image loading="eager" src="/SEGX-logo.png" alt="Proposal Analysis and Proposal Writing Agent" width={600} height={100}/>
       <h1 className="text-3xl font-bold w-full flex justify-center text-blue-900 py-6">Proposal Analysis and Proposal Writing Agent</h1>
       
       <form onSubmit={handleSubmit} method="POST" className="w-full border border-gray-300 rounded p-6 bg-white shadow-md">
        <label htmlFor="profile" className="block text-black font-bold mb-2">
          Select Profile:
        </label>
        <select
          id="profile"
          name="profile"
          className="w-full border border-gray-300 rounded px-3 py-2 mb-4 text-black"
        >
          <option value="Md Shale Newaj">Md Shale Newaj</option>
          <option value="Rakibul Islam">Rakibul Islam</option>
          <option value="Irfanul Alam">Irfanul Alam</option>
        </select>

        <textarea
          id="proposal"
          name="proposal"
          rows={14}
          placeholder="Enter Job description here..."
          className="w-full border border-gray-300 rounded px-3 py-2 mb-4 text-black"
        >
        </textarea>

        <button
          type="submit"
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
        >
          {loading ? "Analyzing..." : "Analysis the job"}
        </button>
      </form>
      
    </div>
    :
    <div>

      <h1>Proposal Analysis Results</h1>
      <p>{reply}</p>
    </div>
    }
    </>
  );
}
