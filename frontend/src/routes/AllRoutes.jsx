import { Routes,Route } from "react-router-dom"
import { Home } from "../Pages/Home"
import { SignIn } from "../Pages/SignIn"
import { Subject } from "../Pages/Subject"
import { PreHome } from "@/pages/PreHome"
import { Admin } from "@/pages/Admin"
import { ClassDetails } from "@/components/ClassDetails"
import { Not404 } from "@/pages/Not404"

export const AllRoutes = () => {
  return (
    <Routes>
        <Route path="/" element={<SignIn />} />
        <Route path="nwhm/home" element={<Home />} />
        <Route path="nwhm/home/:id" element={<Subject />} />
        <Route path="nwhm" element={<PreHome />} />
        <Route path="admin" element={<Admin />} />
        <Route path="admin/:id" element={<ClassDetails />} />
        <Route path="nwhm/*" element={<Not404 />} />
        <Route path="nwhm/home/*" element={<Not404 />} />
        <Route path="*" element={<Not404 />} />
    </Routes>
  )
}