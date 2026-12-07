import { useState, useEffect } from "react";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/api";
import { useParams } from "react-router-dom";

export const SubjectImages = () => {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { id } = useParams();

  useEffect(() => {
    const fetchImages = async () => {
      setLoading(true);
      setError(null);

      try {
        const jwt = JSON.parse(localStorage.getItem("jwt"));

        if (!jwt) {
          throw new Error("No authentication token found. Please log in again.");
        }

        const response = await fetch(`${api}student/subject-image/${id}/`, {
          headers: {
            Authorization: `Bearer ${jwt}`,
          },
        });

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error("Images not found for the specified subject.");
          } else if (response.status === 401) {
            throw new Error("Unauthorized access. Please log in again.");
          } else {
            throw new Error("Failed to fetch images. Please try again later.");
          }
        }

        const data = await
         response.json();
        console.log(data);
        if (!Array.isArray(data)) {
          throw new Error("Unexpected data format received from the server.");
        }

        setImages(data);
      } catch (err) {
        setError(err.message || "An unknown error occurred.");
      } finally {
        setLoading(false);
      }
    };
    fetchImages();
  }, [id]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, index) => (
          <Card key={index} className="overflow-hidden">
            <CardContent className="p-0">
              <Skeleton className="h-48 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return <div className="text-red-500 text-center">{error}</div>;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {images.map((image) => (
        <Dialog key={image.id}>
          <DialogTrigger asChild>
            <Card className="overflow-hidden cursor-pointer transition-transform hover:scale-105">
              <CardContent className="p-0">
                <img
                  src={image.image}
                  alt={`Captured at ${image.captured_at}`}
                  width={300}
                  height={200}
                  className="object-cover w-full h-48"
                />
                <div className="p-2 text-sm text-gray-600 dark:text-gray-400">
                  {format(new Date(image.captured_at), "PPpp")}
                </div>
              </CardContent>
            </Card>
          </DialogTrigger>
          <DialogContent className="max-w-3xl">
            <img
              src={image.image}
              alt={`Captured at ${image.captured_at}`}
              width={800}
              height={600}
              className="object-contain w-full h-auto"
            />
            <p className="mt-2 text-center text-gray-600 dark:text-gray-400">
              Captured at: {format(new Date(image.captured_at), "PPpp")}
            </p>
          </DialogContent>
        </Dialog>
      ))}
    </div>
  );
};

