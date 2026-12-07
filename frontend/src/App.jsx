import Sample from "@/features/Sample";
import { Header } from "@/Layout/Header";
import { AllRoutes } from "@/routes/AllRoutes";
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

function Home() {
  const notify = () => toast("This is a toast notification!");

  return (
    <div className="bg-gray-100 dark:bg-gray-900">
      <Header />
      <AllRoutes />
      <ToastContainer />
    </div>
  )
}

export default Home;