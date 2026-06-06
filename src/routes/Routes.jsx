import { Routes, Route } from "react-router-dom";

import BloodDonorRequest from "../pages/BloodDonorRequest";
import MatchingDashboard from "../pages/MatchingDashboard";
import FinalSummary from "../pages/FinalSummary";

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<BloodDonorRequest />} />
      <Route path="/matching-dashboard" element={<MatchingDashboard />} />
      <Route path="/final-summary" element={<FinalSummary />} />
    </Routes>
  );
};

export default AppRoutes;